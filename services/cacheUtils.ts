/**
 * Sistema de Cache e utilitários de rede compartilhados entre todos os serviços.
 * Extraído do mockApi.ts para permitir a modularização dos serviços.
 */
import { supabase } from '../supabaseClient.ts';

// --- CACHE SYSTEM ---
const cache: Record<string, { data: any, timestamp: number }> = {};
const inFlightRequests: Record<string, Promise<any>> = {};
const cacheVersions: Record<string, number> = {};
export const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
export const METADATA_TTL = 30 * 60 * 1000; // 30 minutes

// Cross-tab cache synchronization
const cacheChannel = new BroadcastChannel('app_cache_sync');

export const fetchWithCache = async <T>(key: string, fetcher: () => Promise<T>, ttl: number = CACHE_TTL): Promise<T> => {
    const now = Date.now();
    if (cache[key] && (now - cache[key].timestamp < ttl)) {
        return cache[key].data;
    }

    if (inFlightRequests[key]) {
        return inFlightRequests[key] as Promise<T>;
    }

    const startVersion = cacheVersions[key] || 0;
    const requestPromise = (async () => {
        try {
            const data = await fetcher();
            if ((cacheVersions[key] || 0) === startVersion) {
                cache[key] = { data, timestamp: Date.now() };
            }
            return data;
        } finally {
            if (inFlightRequests[key] === requestPromise) {
                delete inFlightRequests[key];
            }
        }
    })();

    inFlightRequests[key] = requestPromise;
    return requestPromise;
};

const invalidateKey = (k: string) => {
    delete cache[k];
    delete inFlightRequests[k];
    cacheVersions[k] = (cacheVersions[k] || 0) + 1;
};

export const clearCache = (keys: string[]) => {
    const knownKeys = Array.from(new Set([...Object.keys(cache), ...Object.keys(inFlightRequests)]));
    keys.forEach(key => {
        invalidateKey(key);
        knownKeys.forEach(ck => {
            if (ck === key || ck.startsWith(key + '_')) {
                invalidateKey(ck);
            }
        });
    });
    cacheChannel.postMessage({ type: 'CLEAR_CACHE', keys, prefixes: keys });

    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app-reloadData'));
    }
};

/** Retorna todas as keys atuais do cache (para clear all) */
export const getAllCacheKeys = () => Object.keys(cache);

/** Retorna o company_id do usuário autenticado com cache em memória (evita chamadas RPC repetidas). */
export const getMyCompanyId = async (): Promise<string | null> => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    if (!userId) return null;

    return fetchWithCache(`my_company_id_${userId}`, async () => {
        const { data, error } = await supabase.rpc('get_my_company_id');
        if (error) {
            console.warn('cacheUtils: Erro ao buscar get_my_company_id:', error.message);
            return null;
        }
        return data ?? null;
    }, METADATA_TTL);
};

cacheChannel.onmessage = (event) => {
    if (event.data && event.data.type === 'CLEAR_CACHE' && Array.isArray(event.data.prefixes)) {
        const knownKeys = Array.from(new Set([...Object.keys(cache), ...Object.keys(inFlightRequests)]));
        event.data.prefixes.forEach((prefix: string) => {
            knownKeys.forEach(ck => {
                if (ck === prefix || ck.startsWith(prefix + '_')) {
                    invalidateKey(ck);
                }
            });
        });

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('app-reloadData'));
        }
    }
};

// --- TIMEOUT HELPER ---
const DEFAULT_TIMEOUT = 5000; // 5 seconds

export const withTimeout = <T>(promise: Promise<T> | any, timeoutMs: number = DEFAULT_TIMEOUT, errorMessage?: string): Promise<T> => {
    return Promise.race([
        promise,
        new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error(errorMessage || `Request timed out after ${timeoutMs}ms`)), timeoutMs)
        )
    ]);
};

export const fetchWithRetry = async <T>(fetcher: () => Promise<T>, retries = 2, delay = 1000, timeoutMs = 15000): Promise<T> => {
    try {
        // Envolve a requisição com withTimeout para evitar carregamento infinito caso a internet caia silenciosamente
        return await withTimeout(
            fetcher(),
            timeoutMs,
            'A conexão está instável ou a internet caiu. Verifique sua rede e tente novamente.'
        );
    } catch (error: any) {
        if (error?.name === 'AbortError') {
            throw error;
        }

        // Não fazer retry em erros de permissão/autenticação — não adianta tentar de novo
        const isPermissionError =
            error?.status === 400 ||
            error?.status === 401 ||
            error?.status === 403 ||
            error?.code === '42501' || // insufficient_privilege
            error?.code === 'PGRST301'; // JWT expired
        if (isPermissionError) {
            throw error;
        }

        if (retries <= 0) throw error;

        const isNetworkError =
            error?.message?.includes('aborted') ||
            error?.message?.includes('Failed to fetch') ||
            error?.message?.includes('NetworkError') ||
            error?.message?.includes('conexão está instável') ||
            error?.message?.includes('internet');

        if (isNetworkError) {
            await new Promise(resolve => setTimeout(resolve, delay));
            return fetchWithRetry(fetcher, retries - 1, delay * 2, timeoutMs);
        }
        throw error;
    }
};
