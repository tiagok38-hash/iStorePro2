
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    XCircleIcon, ArchiveBoxIcon} from '../components/icons.tsx';
import { useUser } from '../contexts/UserContext.tsx';
import {
    getCashSessions, getUsers, addCashSession, updateCashSession,
    getProducts, getSales, getCustomers, getReceiptTerms, addCashMovement,
    getSuppliers, getPermissionProfiles, getBrands, getCategories, getProductModels,
    getGrades, getGradeValues, addCustomer, addProduct, cancelSale, getPaymentMethods, updateCustomer,
    getStorageLocations
} from '../services/mockApi.ts';
import {
    CashSession, User, Product, Sale, Customer, ReceiptTermParameter,
    Supplier, PermissionProfile, Brand, Category, ProductModel, Grade,
    GradeValue, PaymentMethodParameter, StorageLocationParameter
} from '../types.ts';
import { toDateValue, getNowISO } from '../utils/dateUtils.ts';
import { useToast } from '../contexts/ToastContext.tsx';
import { SuspenseFallback } from '../components/GlobalLoading.tsx';

const SaleReceiptModal = React.lazy(() => import('../components/SaleReceiptModal.tsx'));
const SaleDetailModal = React.lazy(() => import('../components/SaleDetailModal.tsx'));
const StockSearchModal = React.lazy(() => import('../components/StockSearchModal.tsx'));
const CardPaymentModal = React.lazy(() => import('../components/CardPaymentModal.tsx'));
const CashMovementModal = React.lazy(() => import('../components/CashMovementModal.tsx'));

// Sub-components pesados
const NewSaleView = React.lazy(() => import('../components/pos/NewSaleView.tsx'));

// Sub-components leves (carregamento síncrono mantido para não piscar a interface)
import PosHeader from '../components/pos/PosHeader.tsx';
import PosSidebar from '../components/pos/PosSidebar.tsx';
import CaixasView from '../components/pos/CaixasView.tsx';
import ResumoCaixaView from '../components/pos/ResumoCaixaView.tsx';
import { PosSettingsView } from '../components/PosSettingsView.tsx';

type PosView = 'caixas' | 'pdv' | 'estoque' | 'resumo' | 'config';

const POS: React.FC = () => {
    const { user, permissions } = useUser();
    const isAdmin = user?.permissionProfileId === 'profile-admin' || permissions?.canManageUsers;
    const { showToast } = useToast();
    const navigate = useNavigate();

    // Data State
    const [sessions, setSessions] = useState<CashSession[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [sales, setSales] = useState<Sale[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [permissionProfiles, setPermissionProfiles] = useState<PermissionProfile[]>([]);
    const [brands, setBrands] = useState<Brand[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [productModels, setProductModels] = useState<ProductModel[]>([]);
    const [grades, setGrades] = useState<Grade[]>([]);
    const [gradeValues, setGradeValues] = useState<GradeValue[]>([]);
    const [receiptTerms, setReceiptTerms] = useState<ReceiptTermParameter[]>([]);
    const [paymentMethods, setPaymentMethods] = useState<PaymentMethodParameter[]>([]);
    const [storageLocations, setStorageLocations] = useState<StorageLocationParameter[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // UI state
    const [activeView, setActiveView] = useState<PosView>('caixas');
    const [isStockSearchModalOpen, setIsStockSearchModalOpen] = useState(false);
    const [isCardSimulatorOpen, setIsCardSimulatorOpen] = useState(false);
    const [isOpeningSessionModalOpen, setIsOpeningSessionModalOpen] = useState(false);
    const [openingBalance, setOpeningBalance] = useState<string>('0');
    const [isCashMovementModalOpen, setIsCashMovementModalOpen] = useState(false);
    const [cashMovementType, setCashMovementType] = useState<'suprimento' | 'sangria'>('sangria');

    // Dashboard/Detail state
    const [viewSession, setViewSession] = useState<CashSession | null>(null);
    const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
    const [detailSale, setDetailSale] = useState<Sale | null>(null);
    const [saleToEdit, setSaleToEdit] = useState<Sale | null>(null);
    const [receiptFormat, setReceiptFormat] = useState<'A4' | 'thermal'>('thermal');

    // Filters for CaixasView
    const [startDate, setStartDate] = useState(() => {
        const d = new Date(); d.setDate(d.getDate() - 7);
        return toDateValue(d);
    });
    const [endDate, setEndDate] = useState(toDateValue());
    const [userFilter, setUserFilter] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isReopenModalOpen, setIsReopenModalOpen] = useState(false);
    const [sessionToReopen, setSessionToReopen] = useState<CashSession | null>(null);

    const isFetchingRef = useRef(false);
    const pendingReloadRef = useRef(false);

    const fetchData = useCallback(async (silent = false, retryCount = 0) => {
        if (!user?.id) {
            console.warn('POS: fetchData skipped - user.id not available');
            if (loading) setLoading(false);
            return;
        }
        if (isFetchingRef.current && retryCount === 0) return;
        isFetchingRef.current = true;

        if (!silent) {
            setLoading(true);
            setError(null);
        }

        // Helper to fetch data with individual error handling
        const fetchItem = async <T,>(name: string, fetcher: () => Promise<T>, fallback: T): Promise<T> => {
            try {
                return await fetcher();
            } catch (err) {
                console.error(`POS: Error fetching ${name}:`, err);
                return fallback;
            }
        };

        try {
            // TIER 1: CRITICAL DATA (ESSENTIAL FOR INITIAL VIEW)
            // Fetch sessions, users and sales first to show the cashier summary immediately.
            const [sess, usrs, sls] = await Promise.all([
                getCashSessions(isAdmin ? undefined : user.id), getUsers(), getSales()
            ]);

            setSessions(sess);
            setUsers(usrs);
            setSales(sls);

            // Once priority data is ready, clear global loader
            if (!silent) setLoading(false);

            // TIER 2: BACKGROUND DATA (LOADING WHILE USER VIEWS SUMMARY)
            const productSelect = 'id,sku,brand,category,model,price,wholesalePrice,costPrice,additionalCostPrice,stock,minimumStock,serialNumber,imei1,imei2,batteryHealth,condition,warranty,createdAt,updatedAt,createdBy,color,storageLocation,storage,purchaseOrderId,purchaseItemId,supplierId,origin,commission_enabled,commission_type,commission_value,discount_limit_type,discount_limit_value,barcodes';
            fetchItem('Products', () => getProducts({ select: productSelect, onlyInStock: true }), []).then(setProducts);
            fetchItem('Customers', () => getCustomers(false), []).then(setCustomers);
            fetchItem('Suppliers', getSuppliers, []).then(setSuppliers);
            fetchItem('ReceiptTerms', getReceiptTerms, []).then(setReceiptTerms);
            fetchItem('Permissions', getPermissionProfiles, []).then(setPermissionProfiles);
            fetchItem('Brands', getBrands, []).then(setBrands);
            fetchItem('Categories', getCategories, []).then(setCategories);
            fetchItem('Models', getProductModels, []).then(setProductModels);
            fetchItem('Grades', getGrades, []).then(setGrades);
            fetchItem('GradeValues', getGradeValues, []).then(setGradeValues);
            fetchItem('PaymentMethods', getPaymentMethods, []).then(pms => {
                setPaymentMethods((pms || []).filter(m => m && m.name && !m.name.toLowerCase().includes('pagseguro')));
            });
            fetchItem('StorageLocations', getStorageLocations, []).then(setStorageLocations);

        } catch (error: any) {
            if (error?.name === 'AbortError' || error?.message?.includes('abort')) {
                return;
            }

            console.error('POS: Critical error fetching data:', error);
            if (retryCount < 3) {
                const delay = Math.pow(2, retryCount) * 1000;
                setTimeout(() => fetchData(silent, retryCount + 1), delay);
                return;
            }

            if (!silent) setError(error.message || 'Falha ao carregar os dados do PDV.');
        } finally {
            isFetchingRef.current = false;
            if (!silent) setLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        if (user?.id) {
            fetchData();
        }

        // Smart Reload Listener (cacheUtils já propaga eventos entre abas via app-reloadData)
        let reloadTimer: ReturnType<typeof setTimeout> | null = null;
        const handleSmartReload = () => {
            if (document.visibilityState !== 'visible') {
                pendingReloadRef.current = true;
                return;
            }
            if (reloadTimer) clearTimeout(reloadTimer);
            reloadTimer = setTimeout(() => {
                fetchData(true);
            }, 300);
        };

        const handleVisibility = () => {
            if (document.visibilityState === 'visible' && pendingReloadRef.current) {
                pendingReloadRef.current = false;
                handleSmartReload();
            }
        };

        window.addEventListener('app-reloadData', handleSmartReload);
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            if (reloadTimer) clearTimeout(reloadTimer);
            window.removeEventListener('app-reloadData', handleSmartReload);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [fetchData, user?.id]);

    const augmentedSessions = useMemo(() => {
        const salesBySession: Record<string, Sale[]> = {};
        sales.forEach(sale => {
            if (sale.cashSessionId) {
                if (!salesBySession[sale.cashSessionId]) salesBySession[sale.cashSessionId] = [];
                salesBySession[sale.cashSessionId].push(sale);
            }
        });

        return sessions.map(session => {
            const sessionSales = (salesBySession[session.id] || []).filter(s => s.status !== 'Cancelada');
            const totalSales = sessionSales.reduce((acc, sale) => acc + (sale.total || 0), 0);

            // cashInRegister: fonte de verdade é o banco de dados.
            // salesService.ts atualiza cash_in_register a cada venda, sangria e suprimento.
            // Recalcular aqui causaria duplicação do valor de dinheiro.
            return {
                ...session,
                transactionsValue: totalSales,
            };
        });
    }, [sessions, sales]);

    const currentUserOpenSession = useMemo(() => augmentedSessions.find(s => s.status === 'aberto' && s.userId === user?.id), [augmentedSessions, user]);

    const augmentedViewSession = useMemo(() => {
        if (!viewSession) return null;
        return augmentedSessions.find(s => s.id === viewSession.id) || null;
    }, [viewSession, augmentedSessions]);

    const workingSession = useMemo(() => {
        if (augmentedViewSession?.status === 'aberto') return augmentedViewSession;
        return currentUserOpenSession;
    }, [augmentedViewSession, currentUserOpenSession]);

    const handleViewChange = (view: PosView) => {
        if (view === 'resumo') setViewSession(null);
        setActiveView(view);
    };

    const handleNewSession = () => {
        // RULE: ONE SESSION PER USER PER DAY
        const today = new Date().toISOString().split('T')[0];
        const myTodaySession = sessions.find(s =>
            s.userId === user?.id &&
            s.openTime.startsWith(today)
        );

        if (myTodaySession) {
            if (myTodaySession.status === 'aberto') {
                showToast('Você já possui um caixa aberto.', 'warning');
            } else {
                setSessionToReopen(myTodaySession);
                setIsReopenModalOpen(true);
            }
            return;
        }

        setOpeningBalance('0');
        setIsOpeningSessionModalOpen(true);
    };

    const handleConfirmOpenSession = async () => {
        try {
            const newSession = await addCashSession({
                userId: user?.id || 'system',
                openingBalance: parseFloat(openingBalance) || 0
            }, user?.id, user?.name);
            setSessions(prev => [newSession, ...prev]);
            setIsOpeningSessionModalOpen(false);
            showToast('Caixa aberto com sucesso!', 'success');
            setActiveView('resumo');
        } catch (error) {
            showToast('Erro ao abrir o caixa.', 'error');
        }
    };

    const handleCloseSession = async (session: CashSession) => {
        // RULE 7: Only view and close own sessions
        if (session.userId !== user?.id && !isAdmin) {
            showToast('Acesso NEGADO: Este caixa pertence a outro usuário.', 'error');
            return;
        }

        try {
            // Fix: Send only changed fields to avoid overwriting calculated balances in DB
            const updated = await updateCashSession({
                id: session.id,
                status: 'fechado',
                closeTime: getNowISO()
            }, user?.id, user?.name);

            setSessions(prev => prev.map(s => s.id === updated.id ? updated : s));
            if (viewSession?.id === updated.id) setViewSession(updated);
            showToast('Caixa fechado com sucesso!', 'success');
            setActiveView('caixas');
        } catch (error) { showToast('Erro ao fechar o caixa.', 'error'); }
    };

    const [reopenReason, setReopenReason] = useState('');

    const handleReopenSession = async (session: CashSession, reason?: string) => {
        // RULE 5: Only reopen own sessions (or admin)
        if (session.userId !== user?.id && !isAdmin) {
            showToast('Acesso NEGADO: Este caixa pertence a outro usuário.', 'error');
            return;
        }

        // Only check if the CURRENT USER has an open session. 
        // Other users having open sessions should not prevent me from opening mine.
        const myOpenSession = sessions.find(s => s.status === 'aberto' && s.userId === user?.id);

        if (myOpenSession) {
            showToast('Você já possui um caixa aberto. Feche-o antes de reabrir este.', 'warning');
            return;
        }

        const finalReason = reason || reopenReason.trim();
        if (!finalReason) {
            showToast('É obrigatório informar o motivo para reabrir o caixa.', 'error');
            return;
        }

        try {
            // Fix: Send only changed fields. Clear closeTime using null.
            const updated = await updateCashSession({
                id: session.id,
                status: 'aberto',
                closeTime: null,
                reopenReason: finalReason
            }, user?.id, user?.name);

            // Re-fetch data silently to sync all balances and movements
            await fetchData(true);

            // If it's the current user's session, make it the "Main" session (null viewSession)
            if (updated.userId === user?.id) {
                setViewSession(null);
            } else {
                setViewSession(updated);
            }

            setReopenReason('');
            showToast('Caixa reaberto com sucesso!', 'success');
            setActiveView('resumo');
        } catch (error: any) {
            showToast(error?.message || 'Erro ao reabrir o caixa.', 'error');
        }
    };

    const handleConfirmCashMovement = async (amount: number, reason: string) => {
        const targetSid = workingSession?.id;
        if (!targetSid) {
            showToast('Nenhum caixa selecionado para a movimentação.', 'error');
            return;
        }

        try {
            // Immediate feedback
            setIsCashMovementModalOpen(false);

            const updated = await addCashMovement(targetSid, {
                type: cashMovementType,
                amount: Number(amount),
                reason,
                userId: user?.id || 'system'
            }, user?.id, user?.name);

            // Manual state update for instant feedback
            setSessions(prev => prev.map(s => s.id === updated.id ? updated : s));
            if (viewSession?.id === updated.id) setViewSession(updated);

            showToast('Movimentação registrada com sucesso!', 'success');
        } catch (error: any) {
            showToast(error.message || 'Erro ao registrar movimentação.', 'error');
            setIsCashMovementModalOpen(true); // Reopen on error
        }
    };

    const handlePrintClick = (sale: Sale) => {
        // RULE 6: Block if not owned (OR own session)
        // Check if sale belongs to a session owned by user
        let isOwnSession = false;
        if (sale.cashSessionId) {
            const session = sessions.find(sess => sess.id === sale.cashSessionId);
            if (session && session.userId === user?.id) isOwnSession = true;
        }

        if (sale.salespersonId !== user?.id && !isOwnSession && !isAdmin) {
            showToast('Acesso NEGADO: Esta venda pertence a outro vendedor.', 'error');
            return;
        }
        setDetailSale(null); // Ensure mutual exclusivity
        setReceiptSale(sale);
    };

    const handleSaleSaved = (sale: Sale) => {
        setSaleToEdit(null);
        setActiveView('resumo');
        fetchData();
    };

    const userMap = useMemo(() => users.reduce((acc, u) => ({ ...acc, [u.id]: u.name }), {} as Record<string, string>), [users]);
    const productMap = useMemo(() => products.reduce((acc, p) => ({ ...acc, [p.id]: p }), {} as Record<string, Product>), [products]);
    const userOptions = useMemo(() => users.filter(u => u.active !== false).map(u => ({ value: u.id, label: u.name })), [users]);

    const filteredSessions = useMemo(() => {
        const normalizedSearch = searchTerm.toLowerCase().trim().replace(/^#/, '');

        return augmentedSessions.filter(s => {
            const date = toDateValue(s.openTime);
            const dateMatch = date >= startDate && date <= endDate;
            const userMatch = userFilter ? s.userId === userFilter : true;

            // Se há termo de busca, aplicar filtros adicionais
            if (normalizedSearch) {
                const operatorName = (userMap[s.userId] || '').toLowerCase();
                const operatorMatch = operatorName.includes(normalizedSearch);

                // Busca por ID do caixa (ex: "1", "#1", etc)
                const sessionIdMatch = s.displayId.toString() === normalizedSearch ||
                    s.displayId.toString().includes(normalizedSearch);

                // Busca por ID da venda - encontra caixas que contêm essa venda
                const sessionSalesIds = sales.filter(sale => sale.cashSessionId === s.id).map(sale => sale.id.toLowerCase());
                const saleIdMatch = sessionSalesIds.some(saleId =>
                    saleId.includes(normalizedSearch) ||
                    saleId === `id-${normalizedSearch}`
                );

                const searchMatch = operatorMatch || sessionIdMatch || saleIdMatch;
                return dateMatch && userMatch && searchMatch;
            }

            return dateMatch && userMatch;
        });
    }, [augmentedSessions, startDate, endDate, userFilter, searchTerm, userMap, sales]);

    const sessionSales = useMemo(() => {
        const targetId = (viewSession || currentUserOpenSession)?.id;
        if (!targetId) return [];
        return sales.filter(s => s.cashSessionId === targetId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [sales, viewSession, currentUserOpenSession]);

    if (loading) return <SuspenseFallback fullScreen />;

    if (error) {
        return (
            <div className="flex bg-gray-100 items-center justify-center h-screen p-6">
                <div className="bg-white rounded-[32px] shadow-2xl p-8 max-w-md w-full text-center animate-fade-in-up">
                    <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <XCircleIcon className="h-12 w-12 text-red-500" />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-800 mb-2">Falha ao abrir PDV</h2>
                    <p className="text-gray-600 mb-8 leading-relaxed">
                        {error}
                    </p>
                    <div className="flex flex-col gap-3">
                        <button
                            onClick={() => fetchData()}
                            className="w-full py-4 bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                        >
                            Tentar Novamente
                        </button>
                        <button
                            onClick={() => navigate('/')}
                            className="w-full py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                        >
                            Voltar ao Dashboard
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-gradient-to-br from-[#f3f4f6] to-[#e5e7eb] overflow-hidden">
            <PosSidebar activeView={activeView} onViewChange={handleViewChange} />
            <div className="flex-1 flex flex-col min-w-0">
                <PosHeader cashId={currentUserOpenSession?.displayId} onOpenStockSearch={() => setIsStockSearchModalOpen(true)} onOpenCardSimulator={() => setIsCardSimulatorOpen(true)} />
                <main className="flex-1 overflow-auto px-4 pb-24 md:p-6 md:pb-6">
                    {activeView === 'caixas' && (
                        <CaixasView
                            sessions={filteredSessions} userMap={userMap}
                            onReopen={handleReopenSession} onCloseSession={handleCloseSession}
                            onViewDetails={(s) => { setViewSession(s); setActiveView('resumo'); }}
                            startDate={startDate} setStartDate={setStartDate}
                            endDate={endDate} setEndDate={setEndDate}
                            userOptions={userOptions} userFilter={userFilter} setUserFilter={setUserFilter}
                            currentUserOpenSession={currentUserOpenSession} currentUserId={user?.id}
                            onNewSession={handleNewSession}
                            searchTerm={searchTerm} setSearchTerm={setSearchTerm}
                        />
                    )}
                    {activeView === 'pdv' && (
                        workingSession ? (
                            <React.Suspense fallback={<div className="p-8"><SuspenseFallback /></div>}>
                                <NewSaleView
                                onCancel={() => { setActiveView('resumo'); setSaleToEdit(null); }}
                                onSaleSaved={handleSaleSaved}
                                customers={customers} paymentMethods={paymentMethods}
                                users={users} products={products} suppliers={suppliers}
                                storageLocations={storageLocations}
                                permissionProfiles={permissionProfiles} brands={brands}
                                categories={categories} productModels={productModels}
                                grades={grades} gradeValues={gradeValues} receiptTerms={receiptTerms}

                                onAddNewCustomer={async (data) => {
                                    const nc = await addCustomer(data);
                                    setCustomers(prev => [...prev, nc]);
                                    return nc;
                                }}
                                onAddProduct={async (data) => {
                                    const np = await addProduct(data, user?.id, user?.name);
                                    setProducts(prev => [...prev, np]);
                                    return np;
                                }}
                                openCashSessionId={workingSession.id}
                                openCashSessionDisplayId={workingSession.displayId}
                                onUpdateCustomer={async (data) => {
                                    const updated = await updateCustomer(data, user?.id, user?.name);
                                    if (updated) {
                                        setCustomers(prev => prev.map(c => c.id === updated.id ? updated : c));
                                    }
                                    return updated;
                                }}
                                saleToEdit={saleToEdit}
                            />
                            </React.Suspense>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                                <ArchiveBoxIcon className="h-16 w-16 text-gray-300" />
                                <h3 className="text-xl font-bold text-gray-600">Nenhum caixa aberto</h3>
                                <button onClick={() => setActiveView('caixas')} className="px-6 py-2 bg-primary text-white rounded-lg">Ir para Caixas</button>
                            </div>
                        )
                    )}
                    {activeView === 'resumo' && (
                        <ResumoCaixaView
                            viewSession={augmentedViewSession} currentUserOpenSession={currentUserOpenSession}
                            sessionSales={sessionSales} customers={customers}
                            handleNewSession={handleNewSession} setActiveView={setActiveView}
                            handleOpenCashMovement={(t) => { setCashMovementType(t); setIsCashMovementModalOpen(true); }}
                            handleCloseSession={handleCloseSession} handleReopenSession={handleReopenSession}
                            handleEditSale={(s) => {
                                // RULE: IMMUTABLE SALES - No editing of past sales (Allocated to closed sessions)
                                if (viewSession?.status === 'fechado' || viewSession?.status === 'closed') {
                                    showToast('Vendas de caixas fechados não podem ser editadas.', 'error');
                                    return;
                                }

                                // RULE 5: Only edit own (OR own session)
                                const isOwnSession = viewSession?.userId === user?.id; // viewSession is safe to use here as we are in Resumo view of it
                                if (s.salespersonId !== user?.id && !isOwnSession && !isAdmin) {
                                    showToast('Acesso NEGADO: Esta venda pertence a outro vendedor.', 'error');
                                    return;
                                }
                                setSaleToEdit(s);
                                setActiveView('pdv');
                            }}
                            handleViewClick={(s) => {
                                // RULE 6: Only view own (OR own session)
                                const isOwnSession = viewSession?.userId === user?.id;
                                if (s.salespersonId !== user?.id && !isOwnSession && !isAdmin) {
                                    showToast('Acesso NEGADO: Esta venda pertence a outro vendedor.', 'error');
                                    return;
                                }
                                setReceiptSale(null); // Ensure mutual exclusivity
                                setDetailSale(s);
                            }}
                            handlePrintClick={handlePrintClick}
                            cancelSale={(id, reason) => {
                                // Double check ID ownership before calling API
                                const s = sales.find(x => x.id === id);
                                const isOwnSession = viewSession?.userId === user?.id;

                                if (s && s.salespersonId !== user?.id && !isOwnSession && !isAdmin) {
                                    showToast('Acesso NEGADO.', 'error');
                                    return Promise.reject('Acesso NEGADO');
                                }
                                return cancelSale(id, reason, user?.id, user?.name);
                            }}
                            showToast={showToast} fetchData={fetchData}
                            users={users}
                        />
                    )}
                    {activeView === 'config' && <PosSettingsView customers={customers} receiptTerms={receiptTerms} onUpdateReceiptFormat={setReceiptFormat} />}
                    <React.Suspense fallback={<SuspenseFallback />}>
                        {isStockSearchModalOpen && <StockSearchModal isOpen={isStockSearchModalOpen} onClose={() => setIsStockSearchModalOpen(false)} products={products} />}
                        {isCardSimulatorOpen && (
                            <CardPaymentModal
                                isOpen={isCardSimulatorOpen}
                                onClose={() => setIsCardSimulatorOpen(false)}
                                onConfirm={() => {}}
                                amountDue={0}
                                isSimulator={true}
                            />
                        )}
                        <CashMovementModal isOpen={isCashMovementModalOpen} onClose={() => setIsCashMovementModalOpen(false)} onConfirm={handleConfirmCashMovement} type={cashMovementType} />
                        {detailSale && <SaleDetailModal sale={detailSale} productMap={productMap} customers={customers} users={users} suppliers={suppliers} onClose={() => setDetailSale(null)} />}
                        {receiptSale && <SaleReceiptModal sale={receiptSale} productMap={productMap} customers={customers} users={users} onClose={() => setReceiptSale(null)} initialFormat={receiptFormat} />}
                    </React.Suspense>
                </main>

                {isOpeningSessionModalOpen && (
                    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                        <div className="bg-white rounded-3xl shadow-2xl p-6 w-full max-w-sm animate-scale-in">
                            <h3 className="text-xl font-bold text-gray-800 mb-4 text-center">Abrir Caixa</h3>
                            <div className="mb-6">
                                <label className="block text-sm font-bold text-gray-700 mb-2">Valor Inicial (Fundo de Troco)</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">R$</span>
                                    <input type="number" step="0.01" value={openingBalance} onChange={e => setOpeningBalance(e.target.value)} className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl text-lg font-bold outline-none" placeholder="0,00" autoFocus />
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <button onClick={() => setIsOpeningSessionModalOpen(false)} className="flex-1 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold">Cancelar</button>
                                <button onClick={handleConfirmOpenSession} className="flex-1 py-3 bg-success text-white rounded-xl font-bold shadow-lg shadow-success/20">ABRIR CAIXA</button>
                            </div>
                        </div>
                    </div>
                )}

                {isReopenModalOpen && sessionToReopen && (
                    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
                        <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md animate-scale-in text-center border border-gray-100">
                            <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                                <ArchiveBoxIcon className="h-10 w-10 text-amber-500" />
                            </div>
                            <h3 className="text-2xl font-bold text-gray-800 mb-4">Caixa Já Existente</h3>
                            <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 mb-6">
                                <p className="text-amber-800 text-sm font-medium mb-1">
                                    Existe um caixa fechado hoje às {new Date(sessionToReopen.closeTime || '').toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                </p>
                                <p className="text-xs text-amber-600 font-mono">ID #{sessionToReopen.displayId}</p>
                            </div>
                            <p className="text-gray-600 mb-4 leading-relaxed">
                                O sistema não permite a abertura de múltiplos caixas no mesmo dia para o mesmo usuário.
                                <br />
                                <span className="font-semibold text-gray-800">Deseja reabrir este caixa para continuar?</span>
                            </p>
                            <div className="mb-6">
                                <label className="block text-left text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                                    Motivo da Reabertura <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={reopenReason}
                                    onChange={(e) => setReopenReason(e.target.value)}
                                    placeholder="Informe o motivo para reabrir o caixa..."
                                    className="w-full p-3 border border-gray-300 rounded-xl text-sm resize-none focus:ring-2 focus:ring-primary focus:border-primary"
                                    rows={3}
                                />
                            </div>
                            <div className="flex flex-col gap-3">
                                <button
                                    onClick={() => {
                                        handleReopenSession(sessionToReopen);
                                        setIsReopenModalOpen(false);
                                        setSessionToReopen(null);
                                    }}
                                    disabled={!reopenReason.trim()}
                                    className={`w-full py-4 rounded-2xl font-bold shadow-lg transition-all ${reopenReason.trim() ? 'bg-primary text-white shadow-primary/20 hover:scale-[1.02] active:scale-[0.98]' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                                >
                                    Reabrir Caixa Existente
                                </button>
                                <button
                                    onClick={() => {
                                        setIsReopenModalOpen(false);
                                        setSessionToReopen(null);
                                        setReopenReason('');
                                    }}
                                    className="w-full py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default POS;
