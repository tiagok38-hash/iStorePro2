import React, { createContext, useState, useContext, ReactNode, useEffect, useCallback, useRef } from 'react';
import { User, PermissionSet, CashSession } from '../types.ts';
import {
  getPermissionProfiles,
  login as apiLogin,
  registerAdmin as apiRegisterAdmin,
  logout as apiLogout,
  getProfile,
  getCashSessions,
  clearCache
} from '../services/mockApi.ts';
import { supabase } from '../supabaseClient.ts';
import { useToast } from './ToastContext.tsx';

// =====================================================
// CONFIGURAÇÕES DE SESSÃO E TIMEOUTS
// =====================================================
const KEEP_ALIVE_INTERVAL = 5 * 60 * 1000; // 5 minutos (apenas aba visível)
const BACKGROUND_REFRESH_THRESHOLD = 5 * 60 * 1000; // 5 minutos fora da aba

interface UserContextData {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  permissions: PermissionSet | null;
  isOnline: boolean;
  session: any | null;
  openCashSession: CashSession | null;
  login: (email: string, password_param: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (name: string, email: string, password_param: string) => Promise<void>;
  refreshPermissions: () => Promise<void>;
  checkSession: (forceRefreshData?: boolean) => Promise<void>;
}

const UserContext = createContext<UserContextData | undefined>(undefined);

// Permissões padrão para administradores
const fullPermissions: PermissionSet = {
  canAccessDashboard: true, canAccessEstoque: true, canAccessVendas: true,
  canAccessPOS: true, canAccessClientes: true, canAccessFornecedores: true,
  canAccessRelatorios: true, canAccessEmpresa: true, canAccessOrcamentos: true,
  orcamentoCanCreate: true, orcamentoCanEdit: true, orcamentoCanDelete: true, orcamentoCanConvert: true,
  canCreateProduct: true, canEditProduct: true, canDeleteProduct: true,
  canCompareStock: true, canAccessStockMovement: true, canGenerateLabels: true,
  canBulkUpdatePrices: true, canBulkUpdateLocations: true,
  canEditStock: true,
  canViewPurchases: true, canCreatePurchase: true, canEditPurchase: true,
  canDeletePurchase: true, canLaunchPurchase: true,
  canViewPurchaseKPIs: false,
  canCreateSale: true, canCancelSale: true,
  canViewSalesKPIs: true, canEditSale: true,
  canViewAllSales: true,
  posCanCreateSale: true, posCanEditSale: true, posCanCancelSale: true,
  canManageCompanyData: true, canManageUsers: true,
  canManagePermissions: true, canViewAudit: true,
  canEditOwnProfile: true, canManageMarcasECategorias: true,
  canManageEmployees: true,
  canCreateCustomer: true, canEditCustomer: true, canViewCustomerHistory: true,
  canInactivateCustomer: true, canDeleteCustomer: true,
  canCreateSupplier: true, canEditSupplier: true, canViewSupplierHistory: true,
  canDeleteSupplier: true,
  canManagePaymentMethods: true, canManageBackups: true, canManageParameters: true,
  canAccessFinanceiro: true, canCreateTransaction: true, canEditTransaction: true,
  canDeleteTransaction: true, canViewFinancialKPIs: true,
  canAccessServiceOrders: true, canCreateServiceOrder: true, canEditServiceOrder: true,
  canDeleteServiceOrder: true, canManageServiceOrderStatus: true,
  osCanAccessDashboard: true, osCanAccessCustomers: true, osCanAccessSuppliers: true,
  osCanCreatePurchases: true, osCanEditParts: true, osCanAccessElectronics: true,
  osCanChangeStock: true, osCanDeleteParts: true,
  osCanAccessFinance: true, osCanAccessReports: true, osCanAccessFiscal: true,
  osCanAccessSettings: true,
  canViewServiceOrderProfit: true,
  canAccessCrm: true, canCreateCrmDeal: true, canEditCrmDeal: true,
  canDeleteCrmDeal: true, canMoveCrmDeal: true, canViewAllCrmDeals: true,
  canAccessCatalog: true, canCreateCatalogItem: true, canEditCatalogItem: true, canDeleteCatalogItem: true,
  canViewCatalogStats: true,
  canViewOwnCommission: true,
  canViewAllCommissions: true,
  canCloseCommissionPeriod: true,
  canMarkCommissionPaid: true,
  canEditProductCommissionSettings: true,
  canAccessComissoes: true,
  canViewSaleProfit: true,
  canEditCompletedSale: false,
  canCancelCompletedSale: false,
  canReopenCashRegister: false,
  canManageBancoHoras: true,
  canCreateBancoHoras: true,
  canPayBancoHoras: true,
  osCanViewStockStats: true,
  canViewCrediarios: true, canSettleCrediarios: true, canPrintCrediarios: true,
  isTechnicianProfile: false,
};

// Permissões vazias (Segurança: Deny by Default para novos recursos e falhas de carregamento)
const emptyPermissions: PermissionSet = Object.keys(fullPermissions).reduce((acc, key) => {
  acc[key as keyof PermissionSet] = false;
  return acc;
}, {} as unknown as PermissionSet);

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });

  const [permissions, setPermissions] = useState<PermissionSet | null>(() => {
    try {
      const saved = localStorage.getItem('user');
      if (saved) {
        const u = JSON.parse(saved);
        if (u.permissionProfileId === 'profile-admin') return { ...fullPermissions };
      }
    } catch { }
    return null;
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => !!localStorage.getItem('user'));
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [session, setSession] = useState<any | null>(null);
  const [openCashSession, setOpenCashSession] = useState<CashSession | null>(null);

  const keepAliveRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);
  const lastActiveRef = useRef<number>(Date.now());
  const userRef = useRef<User | null>(user);
  const sessionRef = useRef<any | null>(session);
  const isOnlineRef = useRef<boolean>(isOnline);
  const loadingRef = useRef<boolean>(loading);
  const inFlightCheckRef = useRef<Promise<void> | null>(null);

  useEffect(() => { userRef.current = user; }, [user]);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);
  useEffect(() => { loadingRef.current = loading; }, [loading]);

  const reloadCriticalData = useCallback(async (userId: string, clearHeavyCaches = true) => {
    if (clearHeavyCaches) {
      clearCache(['products', 'sales', 'permission_profiles', 'cash_sessions', 'cash_sessions_' + userId]);
    }
    try {
      const sessions = await getCashSessions(userId);
      const active = sessions.find(s => s.status === 'aberto');
      if (isMountedRef.current) setOpenCashSession(active || null);
    } catch (e) {
      console.warn('UserContext: Erro ao restaurar caixa:', e);
    }
  }, []);

  const updateUserAndPermissions = useCallback(async (userData: User | null, sessionData: any = null) => {
    if (!isMountedRef.current) return;

    if (userData) {
      let currentPermissions = emptyPermissions;
      let activeSession = null;

      try {
        // 1. Definição imediata de permissões básicas/admin para evitar bloqueio da UI
        if (userData.permissionProfileId === 'profile-admin') {
          currentPermissions = { ...fullPermissions };
          setPermissions(currentPermissions); 
        }

        // 2. Busca paralela de dados com timeout de segurança (8 segundos)
        // Usamos withTimeout para garantir que a promessa não fique pendente indefinidamente
        const results = await Promise.race([
          Promise.all([
            getPermissionProfiles(),
            getCashSessions(userData.id)
          ]),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout loading metadata")), 8000))
        ]) as [any[], any[]];

        const [profiles, sessions] = results;
        const profile = profiles.find(p => p.id === userData.permissionProfileId);
        
        if (profile) {
          currentPermissions = { ...emptyPermissions, ...profile.permissions };
        } else if (userData.permissionProfileId === 'profile-admin') {
          currentPermissions = { ...fullPermissions };
        } else {
          currentPermissions = { ...emptyPermissions };
        }
        
        activeSession = sessions.find(s => s.status === 'aberto') || null;
      } catch (e) {
        console.error("UserContext: Falha/Timeout no carregamento de dados complementares", e);
        // Fallback: Manter permissões já definidas (vazias ou admin)
      }

      // 3. Batch State Update (Consistência Atômica)
      setUser(userData);
      setPermissions(currentPermissions);
      setOpenCashSession(activeSession);
      setIsAuthenticated(true);
      if (sessionData) setSession(sessionData);

      localStorage.setItem('user', JSON.stringify(userData));
      if (userData.lastSessionId) localStorage.setItem('local_session_id', userData.lastSessionId);

    } else {
      setUser(null);
      setPermissions(null);
      setIsAuthenticated(false);
      setSession(null);
      setOpenCashSession(null);
      localStorage.removeItem('user');
      localStorage.removeItem('local_session_id');
    }
  }, []);

  const checkSession = useCallback(async (forceRefreshData = false, clearHeavyCaches = false) => {
    if (!forceRefreshData && inFlightCheckRef.current) {
      return inFlightCheckRef.current;
    }

    const now = Date.now();
    const lastCheck = parseInt(sessionStorage.getItem('last_auth_check') || '0');
    if (!forceRefreshData && (now - lastCheck < 3000)) return;
    sessionStorage.setItem('last_auth_check', now.toString());

    if (!navigator.onLine) {
      setIsOnline(false);
      setLoading(false);
      return;
    }
    setIsOnline(true);

    const runCheck = async () => {
      const loadingTimeout = setTimeout(() => {
        if (loadingRef.current && isMountedRef.current) {
          console.warn('UserContext: CheckSession loading timeout hit. Forcing loading false.');
          setLoading(false);
        }
      }, 15000);

      try {
        const { data: { session: currentSession }, error } = await supabase.auth.getSession();
        if (error) {
          if (error.message.includes('invalid_grant') || error.message.includes('refresh_token_not_found')) {
            await updateUserAndPermissions(null);
          }
          return;
        }

        const currentUser = userRef.current;
        const currentStoredSession = sessionRef.current;

        if (currentSession?.user) {
          setSession(currentSession);
          if (!currentUser || currentUser.id !== currentSession.user.id || forceRefreshData) {
            const profile = await getProfile(currentSession.user.id);
            const userData = profile || {
              id: currentSession.user.id,
              email: currentSession.user.email || '',
              name: currentSession.user.user_metadata?.name || 'Usuário',
              permissionProfileId: '',
              phone: '',
              createdAt: currentSession.user.created_at
            } as User;

            if (profile && profile.permissionProfileId !== 'profile-admin') {
              const localSessionId = localStorage.getItem('local_session_id');
              if (profile.lastSessionId && profile.lastSessionId !== localSessionId) {
                showToast('Sua conta foi conectada em outro dispositivo. Desconectando...', 'warning');
                await updateUserAndPermissions(null);
                return;
              }
            }

            await updateUserAndPermissions(userData, currentSession);
            if (forceRefreshData) await reloadCriticalData(userData.id, clearHeavyCaches);
          } else {
            if (currentStoredSession?.access_token !== currentSession.access_token) setSession(currentSession);
            if (currentUser && currentUser.permissionProfileId !== 'profile-admin') {
              const latestProfile = await getProfile(currentUser.id);
              const localSessionId = localStorage.getItem('local_session_id');
              if (latestProfile?.lastSessionId && latestProfile.lastSessionId !== localSessionId) {
                showToast('Login detectado em outro navegador/dispositivo.', 'warning');
                await updateUserAndPermissions(null);
              }
            }
          }
        } else if (currentUser) {
          await updateUserAndPermissions(null);
        }
      } catch (err) {
        console.error('UserContext: Erro crítico no checkSession:', err);
      } finally {
        clearTimeout(loadingTimeout);
        if (isMountedRef.current) setLoading(false);
        if (inFlightCheckRef.current === promise) {
          inFlightCheckRef.current = null;
        }
      }
    };

    const promise = runCheck();
    inFlightCheckRef.current = promise;
    return promise;
  }, [updateUserAndPermissions, reloadCriticalData, showToast]);

  const checkSessionRef = useRef(checkSession);
  useEffect(() => { checkSessionRef.current = checkSession; }, [checkSession]);

  useEffect(() => {
    isMountedRef.current = true;
    checkSessionRef.current(true, false);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      switch (event) {
        case 'SIGNED_IN':
        case 'TOKEN_REFRESHED':
          if (newSession) {
            setSession(newSession);
            if (!userRef.current || userRef.current.id !== newSession.user.id) {
              checkSessionRef.current(true, false);
            }
          }
          break;
        case 'SIGNED_OUT':
          await updateUserAndPermissions(null);
          clearCache(['products', 'sales', 'users', 'cash_sessions', 'company_info', 'permission_profiles']);
          break;
        case 'USER_UPDATED':
          checkSessionRef.current(false);
          break;
      }
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        const timeAway = now - lastActiveRef.current;
        lastActiveRef.current = now;
        if (timeAway > BACKGROUND_REFRESH_THRESHOLD) {
          checkSessionRef.current(true, false);
        } else if (timeAway > 10 * 1000) {
          checkSessionRef.current(false, false);
        }
      } else {
        lastActiveRef.current = Date.now();
      }
    };

    const handleOnline = () => { setIsOnline(true); checkSessionRef.current(true, false); };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    keepAliveRef.current = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      if (userRef.current && isOnlineRef.current) {
        const { error } = await supabase.auth.getUser();
        if (error) {
          console.warn('Keep-alive: Auth error, checking session...', error.message);
          checkSessionRef.current(false);
        }
      }
    }, KEEP_ALIVE_INTERVAL);

    return () => {
      isMountedRef.current = false;
      subscription.unsubscribe();
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (keepAliveRef.current) clearInterval(keepAliveRef.current);
    };
  }, [updateUserAndPermissions]);

  const login = useCallback(async (email: string, password_param: string) => {
    const userData = await apiLogin(email, password_param);
    if (userData) {
      const { data: { session: newSession } } = await supabase.auth.getSession();
      await updateUserAndPermissions(userData, newSession);
      await reloadCriticalData(userData.id);
    }
  }, [updateUserAndPermissions, reloadCriticalData]);

  const register = useCallback(async (name: string, email: string, password_param: string) => {
    const userData = await apiRegisterAdmin(name, email, password_param);
    if (userData) {
      const { data: { session: newSession } } = await supabase.auth.getSession();
      await updateUserAndPermissions(userData, newSession);
    }
  }, [updateUserAndPermissions]);

  const logout = useCallback(async () => {
    const currentId = user?.id;
    const currentName = user?.name;
    await updateUserAndPermissions(null);
    try {
      if (currentId) await apiLogout(currentId, currentName || '');
    } catch (e) { console.warn("Erro logout API", e); }
    setOpenCashSession(null);
    // Limpeza completa de cache sensível ao usuário
    clearCache(['products', 'sales', 'users', 'cash_sessions', 'company_info', 'permission_profiles']);
  }, [user?.id, user?.name, updateUserAndPermissions]);

  const refreshPermissions = useCallback(async () => { if (user) await checkSession(true, true); }, [user, checkSession]);

  const contextValue = React.useMemo(() => ({
    user, isAuthenticated, loading, permissions, isOnline, session, openCashSession,
    login, logout, register, refreshPermissions, checkSession
  }), [user, isAuthenticated, loading, permissions, isOnline, session, openCashSession, login, logout, register, refreshPermissions, checkSession]);

  return <UserContext.Provider value={contextValue}>{children}</UserContext.Provider>;
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) throw new Error('useUser must be used within a UserProvider');
  return context;
};
