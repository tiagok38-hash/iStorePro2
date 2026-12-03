
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { getWhatsAppLink } from '../utils/whatsappUtils.ts';
import { Customer, Sale, Product, Supplier, PurchaseOrder, User } from '../types.ts';
import {
    getCustomers, addCustomer, updateCustomer, deleteCustomer, getCustomerSales, getCustomerById,
    getProducts, getSuppliers, addSupplier, updateSupplier, deleteSupplier,
    getPurchaseOrders, getSales,
    formatCurrency,
    getUsers
} from '../services/mockApi.ts';
import { useToast } from '../contexts/ToastContext.tsx';
import { useUser } from '../contexts/UserContext.tsx';
import { supabase } from '../supabaseClient.ts';
import ConfirmationModal from '../components/ConfirmationModal.tsx';
import CustomerModal from '../components/CustomerModal.tsx';
import SupplierHistoryModal from '../components/SupplierHistoryModal.tsx';
import { SpinnerIcon, EditIcon, TrashIcon, SearchIcon, PlusIcon, UserCircleIcon, ClockIcon, ArrowsUpDownIcon, BirthdayCakeIcon, ChevronDownIcon, ChartBarIcon, WhatsAppIcon, InstagramIcon, EyeSlashIcon, CurrencyDollarIcon, CheckIcon, CloseIcon } from '../components/icons.tsx';
import { SuspenseFallback } from '../components/GlobalLoading.tsx';
import SaleDetailModal from '../components/SaleDetailModal.tsx';
import CrmKanbanBoard from '../components/CrmKanbanBoard.tsx';

// --- Customer Components ---

const PurchaseHistoryModal: React.FC<{
    customer: Customer;
    sales: Sale[];
    users: User[];
    onClose: () => void;
    productMap: Record<string, Product>;
    onViewSale: (sale: Sale) => void;
}> = ({ customer, sales, users, onClose, productMap, onViewSale }) => {
    const [activeTab, setActiveTab] = useState('purchases');

    // Lock body scroll
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, []);

    const modalContent = (
        <div className="fixed inset-0 flex justify-center items-center p-0 sm:p-4" style={{ zIndex: 50 }}>
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black bg-opacity-60 backdrop-blur-sm" onClick={onClose} />

            {/* Modal Container - Maximize Width */}
            <div className="relative bg-surface w-full h-full sm:h-auto sm:max-h-[95vh] sm:rounded-3xl shadow-xl sm:max-w-7xl flex flex-col overflow-hidden border border-border">
                {/* Fixed Header */}
                <div className="flex justify-between items-center p-4 border-b bg-white flex-shrink-0">
                    <h2 className="text-xl font-bold text-primary">Histórico de {customer.name}</h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-full bg-gray-100 text-gray-600 hover:bg-red-100 hover:text-red-600 transition-colors"
                    >
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>

                {/* Scrollable Content */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gray-50/50">
                    {/* Debt Section */}
                    {(() => {
                        const debtDetails = sales.reduce((acc, sale) => {
                            if (sale.status === 'Cancelada') return acc;

                            let pendingAmount = 0;
                            const hadCredit = sale.payments.some(p => p.type === 'pending' || p.method === 'Crediário' || p.method === 'Crediario');

                            if (hadCredit) {
                                if (sale.currentDebtBalance !== undefined && sale.currentDebtBalance !== null) {
                                    pendingAmount = sale.currentDebtBalance;
                                } else {
                                    pendingAmount = sale.payments
                                        .filter(p => p.type === 'pending' || p.method === 'Crediário' || p.method === 'Crediario')
                                        .reduce((sum, p) => sum + p.value, 0);
                                }
                            }

                            if (pendingAmount > 0) {
                                const salesperson = users.find(u => u.id === sale.salespersonId)?.name || 'Desconhecido';
                                const internalNote = sale.payments.find(p => p.type === 'pending' || p.method === 'Crediário' || p.method === 'Crediario')?.internalNote;
                                acc.push({
                                    id: sale.cashSessionDisplayId ? `${sale.cashSessionDisplayId}` : sale.id.substring(0, 8),
                                    fullId: sale.id,
                                    date: sale.date,
                                    amount: pendingAmount,
                                    salesperson,
                                    internalNote
                                });
                            }
                            return acc;
                        }, [] as { id: string, fullId: string, date: string, amount: number, salesperson: string, internalNote?: string }[]);

                        const totalDebt = debtDetails.reduce((sum, d) => sum + d.amount, 0);

                        if (totalDebt > 0) {
                            return (
                                <div className="mb-6 bg-red-50 border border-red-200 rounded-2xl overflow-hidden shadow-sm">
                                    <div className="p-4 flex items-center justify-between border-b border-red-200 bg-red-100/30">
                                        <span className="text-red-800 font-bold flex items-center gap-2 text-base">
                                            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span>
                                            Valor em Aberto (Dívida Total)
                                        </span>
                                        <span className="text-2xl font-black text-red-700">{formatCurrency(totalDebt)}</span>
                                    </div>
                                    <div className="max-h-48 overflow-y-auto bg-white/50">
                                        {debtDetails.map((debt, index) => (
                                            <div key={index} className="flex justify-between items-start p-3 border-b border-red-100 last:border-0 hover:bg-red-50/50 transition-colors">
                                                <div className="flex flex-col gap-1">
                                                    <span className="font-bold text-red-900 text-sm">Venda #{debt.id}</span>
                                                    <span className="text-red-700 text-xs flex items-center gap-2">
                                                        <ClockIcon className="h-3 w-3" />
                                                        {new Date(debt.date).toLocaleDateString('pt-BR')} • {new Date(debt.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                                <span className="font-bold text-red-700 text-base">{formatCurrency(debt.amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        }
                        return null;
                    })()}

                    {/* Tabs */}
                    <div className="border-b border-border mb-6">
                        <nav className="-mb-px flex space-x-6">
                            <button onClick={() => setActiveTab('purchases')} className={`py-3 px-2 border-b-2 text-base font-bold transition-all ${activeTab === 'purchases' ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-primary hover:border-gray-300'}`}>Compras</button>
                            <button onClick={() => setActiveTab('tradeins')} className={`py-3 px-2 border-b-2 text-base font-bold transition-all ${activeTab === 'tradeins' ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-primary hover:border-gray-300'}`}>Trocas / Vendas para Loja</button>
                        </nav>
                    </div>

                    {/* Tab Content */}
                    {activeTab === 'purchases' && (
                        sales.length === 0 ? <p className="text-muted text-center py-8 text-lg font-medium">Nenhuma compra encontrada.</p> : (
                            <ul className="space-y-4">
                                {[...sales].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(sale => {
                                    const isCancelled = sale.status === 'Cancelada';
                                    return (
                                        <li key={sale.id} className={`border rounded-2xl overflow-hidden shadow-sm transition-all hover:shadow-md ${isCancelled ? 'border-red-200 bg-red-50/30' : 'border-green-100 bg-green-50/40'}`}>
                                            <div className="grid grid-cols-1 lg:grid-cols-12">
                                                {/* Left Column: Info & Products */}
                                                <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-green-100">
                                                    <div>
                                                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                                            <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                                                                <span className="bg-white/60 px-2 py-1 rounded-md border border-green-100">ID: #{sale.cashSessionDisplayId || sale.id.substring(0, 8)}</span>
                                                                <span className="flex items-center gap-1"><ClockIcon className="h-3.5 w-3.5" /> {new Date(sale.date).toLocaleDateString('pt-BR')} {new Date(sale.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                                                            </div>
                                                            {isCancelled && <span className="px-2.5 py-1 bg-red-100 text-red-700 rounded-lg text-[10px] font-bold border border-red-200 uppercase tracking-wide">Cancelada</span>}
                                                        </div>

                                                        <ul className="space-y-3">
                                                            {sale.items.map((item, index) => {
                                                                const product = productMap[item.productId];
                                                                return (
                                                                    <li key={index} className="flex flex-col">
                                                                        <span className={`text-base font-bold ${isCancelled ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                                                                            {product?.model || item.productName || item.model || 'Produto desconhecido'}
                                                                            {item.quantity > 1 && <span className="text-xs font-medium text-gray-500 ml-2">x{item.quantity}</span>}
                                                                        </span>
                                                                        <div className="flex flex-wrap gap-3 text-xs text-gray-500 mt-1">
                                                                            {(product?.imei1 || (item as any).imei1) && <span>IMEI: <span className="font-mono">{product?.imei1 || (item as any).imei1}</span></span>}
                                                                            {product?.batteryHealth !== undefined && product?.condition !== 'Novo' && product?.condition !== 'CPO' && <span>Bateria: <span className={product.batteryHealth < 80 ? 'text-red-500 font-bold' : 'text-green-500 font-bold'}>{product.batteryHealth}%</span></span>}
                                                                        </div>
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    </div>

                                                    <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-end">
                                                        <button onClick={() => onViewSale(sale)} className="text-xs font-semibold text-primary hover:text-primary-dark hover:underline flex items-center gap-1">
                                                            Ver detalhes completas &rarr;
                                                        </button>
                                                        <div className="text-right">
                                                            <span className="block text-[10px] uppercase font-bold text-gray-400 tracking-wider">Total da Venda</span>
                                                            <span className={`text-xl font-black ${isCancelled ? 'text-gray-400 line-through' : 'text-green-600'}`}>{formatCurrency(sale.total)}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Right Column: Payments */}
                                                <div className={`lg:col-span-5 p-4 sm:p-5 ${isCancelled ? 'bg-red-50/50' : 'bg-green-50/20'}`}>
                                                    <div className="flex flex-col h-full justify-between">
                                                        <div>
                                                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Pagamentos</h4>
                                                            <div className="space-y-2">
                                                                {sale.payments.map((p, idx) => (
                                                                    <div key={idx} className="flex justify-between items-baseline text-sm">
                                                                        <span className="font-medium text-gray-700">{p.method}</span>
                                                                        <div className="flex flex-col items-end">
                                                                            <span className={`font-bold ${isCancelled ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{formatCurrency(p.value + (p.fees || 0))}</span>
                                                                            {p.type !== 'Sem Juros' && (p.fees || 0) > 0 && (
                                                                                <span className="text-[10px] text-red-500">Taxas: {formatCurrency(p.fees)}</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                            {sale.payments.some(p => p.internalNote) && (
                                                                <div className="mt-3 pt-3 border-t border-gray-200/50">
                                                                    {sale.payments.filter(p => p.internalNote).map((p, idx) => (
                                                                        <p key={idx} className="text-[10px] text-blue-600 font-medium italic bg-blue-50 p-1.5 rounded-lg border border-blue-100">
                                                                            Obs: {p.internalNote}
                                                                        </p>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="mt-4 pt-4 border-t border-gray-200/50 flex items-center gap-1.5 justify-end text-xs text-gray-500">
                                                            <UserCircleIcon className="h-4 w-4" />
                                                            <span>Vendedor: <span className="font-semibold text-gray-700">{users.find(u => u.id === sale.salespersonId)?.name || 'Desconhecido'}</span></span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )
                    )}
                    {activeTab === 'tradeins' && (
                        (() => {
                            const validTradeIns = (customer.tradeInHistory || []).filter(tradeIn => {
                                const sale = sales.find(s => s.id === tradeIn.saleId);
                                return !sale || sale.status !== 'Cancelada';
                            });

                            if (validTradeIns.length === 0) return <p className="text-muted text-center py-8 text-lg font-medium">Nenhuma troca encontrada.</p>;

                            return (
                                <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {[...validTradeIns].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(tradeIn => (
                                        <li key={tradeIn.id} className="border border-gray-200 p-4 rounded-2xl bg-white hover:shadow-md transition-shadow">
                                            <div className="flex justify-between items-start mb-3">
                                                <div>
                                                    <span className="block font-bold text-gray-900 text-base">{tradeIn.model}</span>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <span className="bg-gray-100 px-2 py-0.5 rounded text-[10px] font-bold text-gray-600 border border-gray-200">Ref: #{tradeIn.saleId}</span>
                                                    </div>
                                                </div>
                                                <span className='text-success font-black text-lg'>{formatCurrency(tradeIn.value)}</span>
                                            </div>

                                            <div className="bg-gray-50 rounded-xl p-3 text-xs space-y-1.5 border border-gray-100">
                                                <div className="flex justify-between">
                                                    <span className="text-gray-500 font-medium">Data</span>
                                                    <span className="font-mono text-gray-700">{new Date(tradeIn.date).toLocaleDateString()}</span>
                                                </div>
                                                {tradeIn.imei1 && (
                                                    <div className="flex justify-between">
                                                        <span className="text-gray-500 font-medium">IMEI</span>
                                                        <span className="font-mono text-gray-700">{tradeIn.imei1}</span>
                                                    </div>
                                                )}
                                                {tradeIn.batteryHealth !== undefined && tradeIn.batteryHealth !== null && (
                                                    <div className="flex justify-between">
                                                        <span className="text-gray-500 font-medium">Bateria</span>
                                                        <span className={`font-bold ${tradeIn.batteryHealth < 80 ? 'text-red-500' : 'text-green-500'}`}>{tradeIn.batteryHealth}%</span>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="mt-3 flex justify-end">
                                                <div className="text-[10px] text-gray-400 flex items-center gap-1">
                                                    <UserCircleIcon className="h-3.5 w-3.5" />
                                                    <span>{tradeIn.salespersonName}</span>
                                                </div>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            );
                        })()
                    )}
                </div>
            </div>
        </div>
    );

    return ReactDOM.createPortal(modalContent, document.body);
};

// --- Date Helper ---
const parseBrazilianDate = (dateStr: string | undefined): Date | null => {
    if (!dateStr) return null;
    // Handle dd/mm/yyyy format
    const parts = dateStr.split('/');
    if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1; // months are 0-indexed
        const year = parseInt(parts[2], 10);
        if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
            return new Date(year, month, day);
        }
    }
    // Fallback: try ISO format
    const date = new Date(dateStr + 'T00:00:00');
    return isNaN(date.getTime()) ? null : date;
};

// --- Main Page Component ---

const isBirthdayInPeriod = (birthDateStr: string | undefined, period: 'dia' | 'semana' | 'mês'): boolean => {
    if (!birthDateStr) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const birthDate = parseBrazilianDate(birthDateStr);
    if (!birthDate) return false;

    const birthMonth = birthDate.getMonth();
    const birthDay = birthDate.getDate();

    switch (period) {
        case 'dia':
            return birthMonth === today.getMonth() && birthDay === today.getDate();

        case 'semana':
            const endOfWeek = new Date(today);
            endOfWeek.setDate(today.getDate() + 6);

            const birthdayThisYear = new Date(today.getFullYear(), birthMonth, birthDay);
            if (birthdayThisYear >= today && birthdayThisYear <= endOfWeek) {
                return true;
            }

            if (endOfWeek.getFullYear() > today.getFullYear()) {
                const birthdayNextYear = new Date(today.getFullYear() + 1, birthMonth, birthDay);
                if (birthdayNextYear >= today && birthdayNextYear <= endOfWeek) {
                    return true;
                }
            }
            return false;

        case 'mês':
            return birthMonth === today.getMonth();
    }
    return false;
};


const CustomersAndSuppliers: React.FC = () => {
    const [searchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState<'clientes' | 'crm' | 'fornecedores'>('clientes');
    const { showToast } = useToast();
    const { permissions, user } = useUser();

    // Common states
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEntity, setEditingEntity] = useState<Partial<Customer & Supplier> | null>(null);

    // Customer states
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [customerSales, setCustomerSales] = useState<Sale[]>([]);
    const [customerForHistory, setCustomerForHistory] = useState<Customer | null>(null);
    const [customerToInactivate, setCustomerToInactivate] = useState<Customer | null>(null);
    const [showInactive, setShowInactive] = useState(false);
    const [productMap, setProductMap] = useState<Record<string, Product>>({});
    const [products, setProducts] = useState<Product[]>([]);
    const [customerSortOrder, setCustomerSortOrder] = useState<'newest' | 'oldest'>('newest');
    const [birthdayFilter, setBirthdayFilter] = useState<'none' | 'dia' | 'semana' | 'mês'>('none');
    const [isBirthdayDropdownOpen, setIsBirthdayDropdownOpen] = useState(false);
    const birthdayDropdownRef = useRef<HTMLDivElement>(null);
    const [rankingFilter, setRankingFilter] = useState<'none' | 'highest' | 'lowest'>('none');
    const [isRankingDropdownOpen, setIsRankingDropdownOpen] = useState(false);
    const rankingDropdownRef = useRef<HTMLDivElement>(null);
    const [allSales, setAllSales] = useState<Sale[]>([]);
    const [openDebts, setOpenDebts] = useState<Map<string, number>>(new Map());
    const [saleToView, setSaleToView] = useState<Sale | null>(null);

    // Supplier states
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
    const [supplierSortOrder, setSupplierSortOrder] = useState<'newest' | 'oldest'>('newest');
    const [supplierToDelete, setSupplierToDelete] = useState<Supplier | null>(null);
    const [supplierForHistory, setSupplierForHistory] = useState<Supplier | null>(null);
    const [supplierPurchases, setSupplierPurchases] = useState<PurchaseOrder[]>([]);

    // Filters logic
    const [showDebtorsOnly, setShowDebtorsOnly] = useState(false);

    // Shared data
    const [users, setUsers] = useState<User[]>([]);

    useEffect(() => {
        if (searchParams.get('filter') === 'debtors') {
            setShowDebtorsOnly(true);
            setActiveTab('clientes');
        }
    }, [searchParams]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (birthdayDropdownRef.current && !birthdayDropdownRef.current.contains(event.target as Node)) {
                setIsBirthdayDropdownOpen(false);
            }
            if (rankingDropdownRef.current && !rankingDropdownRef.current.contains(event.target as Node)) {
                setIsRankingDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const isFetchingRef = useRef(false);
    const pendingReloadRef = useRef(false);

    const fetchData = useCallback(async (silent = false, retryCount = 0) => {
        if (isFetchingRef.current && retryCount === 0) return;
        isFetchingRef.current = true;
        if (!silent) setLoading(true);
        try {
            const [customersData, productsData, suppliersData, purchasesData, usersData, installmentsResult] = await Promise.all([
                getCustomers(false),
                getProducts(),
                getSuppliers(),
                getPurchaseOrders(),
                getUsers(),
                supabase
                    .from('credit_installments')
                    .select('customer_id, amount, amount_paid')
                    .in('status', ['pending', 'partial', 'overdue'])
            ]);

            const openDebtsMap = new Map<string, number>();
            if (installmentsResult && installmentsResult.data) {
                installmentsResult.data.forEach((inst: any) => {
                    if (!inst.customer_id) return;
                    const remaining = Math.max(0, Number(inst.amount || 0) - Number(inst.amount_paid || 0));
                    if (remaining > 0) {
                        openDebtsMap.set(inst.customer_id, (openDebtsMap.get(inst.customer_id) || 0) + remaining);
                    }
                });
            }
            setOpenDebts(openDebtsMap);

            // Auto-heal out-of-sync credit_used in DB and in-memory
            customersData.forEach((c: Customer) => {
                const realDebt = openDebtsMap.get(c.id) || 0;
                const currentUsed = Number(c.credit_used || 0);
                if (Math.abs(currentUsed - realDebt) > 0.01) {
                    c.credit_used = realDebt;
                    supabase.from('customers').update({ credit_used: realDebt }).eq('id', c.id).then();
                }
            });

            setCustomers(customersData);
            setSuppliers(suppliersData);
            setProductMap(productsData.reduce((acc, p) => ({ ...acc, [p.id]: p }), {}));
            setProducts(productsData);
            setPurchases(purchasesData);
            setUsers(usersData);

            // Fetch sales separately so it doesn't block customers from loading
            try {
                const salesData = await getSales();
                setAllSales(salesData);
            } catch (salesError) {
                console.error('Error loading sales (non-critical):', salesError);
                setAllSales([]);
            }
        } catch (error) {
            console.error('Customers: Error loading data:', error);

            // Auto-retry once after short delay (handles reconnection issues after idle)
            if (retryCount < 1) {
                setTimeout(() => fetchData(silent, retryCount + 1), 2000);
                return;
            }

            if (!silent) showToast('Erro ao carregar dados.', 'error');
        } finally {
            isFetchingRef.current = false;
            if (!silent) setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchData();

        // Recarrega silenciosamente quando outra parte do sistema invalida o cache
        // (ex: atualização de limite de crédito feita no PDV via crediário)
        let reloadTimer: ReturnType<typeof setTimeout> | null = null;
        const handleReload = () => {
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
                handleReload();
            }
        };

        window.addEventListener('app-reloadData', handleReload);
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            if (reloadTimer) clearTimeout(reloadTimer);
            window.removeEventListener('app-reloadData', handleReload);
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [fetchData]);

    const availableTabs = useMemo(() => {
        const tabs = [];
        if (permissions?.canAccessClientes) {
            tabs.push({ id: 'clientes', label: 'Clientes' });
        }
        tabs.push({ id: 'crm', label: 'CRM' });
        if (permissions?.canAccessFornecedores) {
            tabs.push({ id: 'fornecedores', label: 'Fornecedores' });
        }
        return tabs;
    }, [permissions]);

    useEffect(() => {
        if (availableTabs.length > 0 && !availableTabs.find(t => t.id === activeTab)) {
            setActiveTab(availableTabs[0].id as 'clientes' | 'crm' | 'fornecedores');
        }
    }, [availableTabs, activeTab]);

    const handleOpenModal = async (entity: Partial<Customer & Supplier> | null = null) => {
        if (entity?.id) {
            // Busca dados frescos do banco (sem cache) para garantir que
            // credit_limit, credit_used e allow_credit estejam atualizados.
            // Isso evita que o modal mostre dados antigos quando o limite
            // foi alterado externamente (ex: via crediário no PDV).
            try {
                const fresh = await getCustomerById(entity.id);
                setEditingEntity(fresh || entity);
            } catch {
                setEditingEntity(entity); // fallback para o dado em memória
            }
        } else {
            setEditingEntity(entity);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingEntity(null);
    };

    const [isSaving, setIsSaving] = useState(false);

    const handleSaveEntity = async (entityData: any, entityType: 'Cliente' | 'Fornecedor' | 'Ambos', personType: 'Pessoa Física' | 'Pessoa Jurídica') => {
        if (isSaving) return; // Prevent duplicate calls
        setIsSaving(true);
        try {
            const isEditing = !!entityData.id;
            const originTab = activeTab; // 'clientes' or 'fornecedores'

            // --- Lógica para Cliente ---
            if (entityType === 'Cliente' || entityType === 'Ambos') {
                const customerPayload: any = {
                    name: entityData.name,
                    email: entityData.email,
                    phone: entityData.phone,
                    address: entityData.address,
                    avatarUrl: entityData.avatarUrl,
                    instagram: entityData.instagram,
                    contact2: entityData.contact2,
                    credit_limit: entityData.credit_limit,
                    credit_used: entityData.credit_used,
                    allow_credit: entityData.allow_credit,
                    customTag: (entityData.customTag === 'OS Rápida' && (entityData.cpf || (entityData.address && entityData.address.street))) ? null : entityData.customTag,
                };
                if (personType === 'Pessoa Física') {
                    customerPayload.cpf = entityData.cpf;
                    customerPayload.rg = entityData.rg;
                    customerPayload.birthDate = entityData.birthDate;
                }

                if (isEditing && originTab === 'clientes') {
                    await updateCustomer({ ...customerPayload, id: entityData.id }, user?.id, user?.name);
                } else {
                    await addCustomer(customerPayload, user?.id, user?.name);

                    // Se moveu de Fornecedor para Cliente (exclusivo), tenta apagar o fornecedor antigo
                    if (isEditing && originTab === 'fornecedores' && entityType === 'Cliente') {
                        try {
                            await deleteSupplier(entityData.id);
                            showToast('Fornecedor movido para Cliente com sucesso!', 'success');
                        } catch (e) {
                            console.warn("Could not delete original supplier:", e);
                            showToast('Novo cliente criado, mas o fornecedor original não pôde ser excluído (possui vínculos).', 'warning');
                        }
                    }
                }
            }

            // --- Lógica para Fornecedor ---
            if (entityType === 'Fornecedor' || entityType === 'Ambos') {
                const supplierPayload: any = {
                    name: entityData.name,
                    contactPerson: entityData.name,
                    email: entityData.email,
                    phone: entityData.phone,
                    avatarUrl: entityData.avatarUrl,
                    instagram: entityData.instagram,
                    contact2: entityData.contact2,
                    cpf: undefined,
                    rg: undefined,
                    birthDate: undefined,
                    cnpj: undefined
                };

                if (personType === 'Pessoa Física') {
                    supplierPayload.cpf = entityData.cpf;
                    supplierPayload.rg = entityData.rg;
                    supplierPayload.birthDate = entityData.birthDate;
                } else {
                    supplierPayload.cnpj = entityData.cnpj;
                }

                if (entityData.address) {
                    const addr = entityData.address;
                    supplierPayload.address = typeof addr === 'string' ? addr :
                        `${addr.street || ''} ${addr.number || ''}, ${addr.neighborhood || ''} - ${addr.city || ''}/${addr.state || ''}`;
                }

                if (isEditing && originTab === 'fornecedores') {
                    await updateSupplier({ ...supplierPayload, id: entityData.id }, user?.id, user?.name);
                } else {
                    await addSupplier(supplierPayload, user?.id, user?.name);

                    // Se moveu de Cliente para Fornecedor (exclusivo), tenta apagar o cliente antigo
                    if (isEditing && originTab === 'clientes' && entityType === 'Fornecedor') {
                        try {
                            await deleteCustomer(entityData.id);
                            showToast('Cliente movido para Fornecedor com sucesso!', 'success');
                        } catch (e) {
                            console.warn("Could not delete original customer:", e);
                            showToast('Novo fornecedor criado, mas o cliente original não pôde ser excluído (possui vendas vinculadas).', 'warning');
                        }
                    }
                }
            }

            if (!((isEditing && originTab === 'fornecedores' && entityType === 'Cliente') || (isEditing && originTab === 'clientes' && entityType === 'Fornecedor'))) {
                showToast('Dados salvos com sucesso!', 'success');
            }

            fetchData();
            handleCloseModal();
        } catch (error: any) {
            console.error("Erro ao salvar entidade:", error);
            showToast(error.message || 'Erro ao salvar.', 'error');
        } finally {
            setIsSaving(false);
        }
    };


    const customerStats = useMemo(() => {
        const totals = new Map<string, number>();
        const debts = new Map<string, number>();

        allSales.forEach(sale => {
            if (sale.status !== 'Cancelada') {
                const current = totals.get(sale.customerId) || 0;
                totals.set(sale.customerId, current + sale.total);
            }
        });

        // Popula debts a partir das parcelas abertas reais (ou credit_used sincronizado)
        customers.forEach(c => {
            const used = openDebts.has(c.id) ? (openDebts.get(c.id) || 0) : Number(c.credit_used || 0);
            if (used > 0) {
                debts.set(c.id, used);
            }
        });

        return { totals, debts };
    }, [allSales, customers, openDebts]);

    // --- Customer Logic ---
    const filteredCustomers = useMemo(() => {
        // Se showInactive está ligado, mostra APENAS os inativos. Se desligado, mostra apenas os ativos.
        const searchLower = searchTerm.toLowerCase();
        const searchDigits = searchTerm.replace(/\D/g, '');

        let filtered = customers.filter(c => {
            const cpfDigits = (c.cpf || '').replace(/\D/g, '');
            const phoneDigits = (c.phone || '').replace(/\D/g, '');
            
            const cpfMatch = searchDigits ? cpfDigits.includes(searchDigits) : (c.cpf || '').includes(searchTerm);
            const phoneMatch = searchDigits ? phoneDigits.includes(searchDigits) : (c.phone || '').includes(searchTerm);

            return (showInactive ? c.active === false : c.active !== false) &&
            (
                (c.name || '').toLowerCase().includes(searchLower) ||
                (c.email || '').toLowerCase().includes(searchLower) ||
                cpfMatch ||
                phoneMatch
            );
        });

        if (birthdayFilter !== 'none') {
            filtered = filtered.filter(c => isBirthdayInPeriod(c.birthDate, birthdayFilter));
        }

        const customersWithStats = filtered.map(c => ({
            ...c,
            totalPurchases: customerStats.totals.get(c.id) || 0,
            debt: (customerStats.debts.get(c.id) || 0)
        }));

        let result = customersWithStats;
        if (showDebtorsOnly) {
            result = result.filter(c => c.debt > 0);
        }

        return result.sort((a, b) => {
            if (rankingFilter === 'highest') {
                return b.totalPurchases - a.totalPurchases;
            }
            if (rankingFilter === 'lowest') {
                return a.totalPurchases - b.totalPurchases;
            }

            if (customerSortOrder === 'newest') {
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            }
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        });
    }, [customers, searchTerm, customerSortOrder, birthdayFilter, rankingFilter, allSales, showDebtorsOnly]);

    const handleDeleteCustomerConfirm = async () => {
        if (!customerToDelete) return;
        try {
            await deleteCustomer(customerToDelete.id, user?.id, user?.name);
            showToast('Cliente excluído com sucesso!', 'success');
            fetchData(); setCustomerToDelete(null);
        } catch (error: any) {
            console.error('Error deleting customer:', error);
            if (error.message?.includes('vínculos') || error.code === '23503') {
                showToast('Este cliente possui histórico e não pode ser excluído. Use a opção de Inativar.', 'warning');
            } else {
                showToast('Erro ao excluir cliente.', 'error');
            }
            setCustomerToDelete(null);
        }
    };

    const handleInactivateCustomerConfirm = async () => {
        if (!customerToInactivate) return;
        try {
            const newStatus = customerToInactivate.active === false;
            await updateCustomer({ id: customerToInactivate.id, active: newStatus }, user?.id, user?.name);
            showToast(`Cliente ${newStatus ? 'reativado' : 'inativado'} com sucesso!`, 'success');
            fetchData();
            setCustomerToInactivate(null);
        } catch (error) {
            console.error('Error toggling customer active status:', error);
            showToast('Erro ao alterar status do cliente.', 'error');
        }
    };
    const handleViewHistory = async (customer: Customer) => {
        // Fetch fresh customer data directly from DB (no cache) to ensure tradeInHistory is up to date
        const freshCustomer = await getCustomerById(customer.id);

        const sales = await getCustomerSales(customer.id);
        setCustomerSales(sales);
        setCustomerForHistory(freshCustomer || customer);
        setIsHistoryOpen(true);
    }

    // --- Supplier Logic ---
    const filteredSuppliers = useMemo(() => {
        const filtered = suppliers.filter(s => (s.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || s.cnpj?.toLowerCase().includes(searchTerm.toLowerCase()));
        return filtered.sort((a, b) => {
            const dateA = new Date(a.createdAt || (a as any).created_at || 0).getTime();
            const dateB = new Date(b.createdAt || (b as any).created_at || 0).getTime();
            return supplierSortOrder === 'newest' ? dateB - dateA : dateA - dateB;
        });
    }, [suppliers, searchTerm, supplierSortOrder]);

    const handleDeleteSupplierConfirm = async () => {
        if (!supplierToDelete) return;
        try {
            await deleteSupplier(supplierToDelete.id, user?.id, user?.name);
            showToast('Fornecedor excluído com sucesso!', 'success');
            fetchData(); setSupplierToDelete(null);
        } catch (error) { showToast('Erro ao excluir fornecedor.', 'error'); }
    };
    const handleViewSupplierHistory = (supplier: Supplier) => {
        const history = purchases.filter(p => p.supplierId === supplier.id);
        setSupplierPurchases(history);
        setSupplierForHistory(supplier);
    };

    const renderCustomersTab = () => (
        <div className="bg-surface rounded-3xl border border-border p-4 sm:p-6 shadow-sm">
            {/* Mobile Header: Full Width Search & Scrollable Filters */}
            <div className="flex flex-col gap-3 mb-4 md:hidden">
                <div className="relative">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Buscar por nome ou email..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="pl-10 h-11 border rounded-xl w-full bg-white border-gray-200 focus:ring-primary focus:border-primary text-[13px] shadow-sm outline-none transition-all"
                    />
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4">
                    <button
                        onClick={() => setCustomerSortOrder(o => o === 'newest' ? 'oldest' : 'newest')}
                        className="shrink-0 h-10 px-4 bg-gray-100 text-gray-700 rounded-xl border border-gray-200 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider hover:bg-gray-200 active:bg-gray-300 shadow-sm transition-all"
                    >
                        <ArrowsUpDownIcon className="h-4 w-4 text-gray-500" />
                        {customerSortOrder === 'newest' ? 'Recentes' : 'Antigos'}
                    </button>

                    <div className="relative shrink-0">
                        <select
                            value={birthdayFilter}
                            onChange={e => setBirthdayFilter(e.target.value as any)}
                            className="appearance-none h-10 px-9 py-1.5 bg-gray-100 border border-gray-200 rounded-xl text-[10px] font-bold uppercase tracking-wider text-gray-700 focus:outline-none focus:ring-0 shadow-sm hover:bg-gray-200 transition-all"
                        >
                            <option value="none">Aniversários</option>
                            <option value="dia">Hoje</option>
                            <option value="semana">Semana</option>
                            <option value="mês">Mês</option>
                        </select>
                        <BirthdayCakeIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-pink-500 pointer-events-none" />
                        <ChevronDownIcon className="absolute right-3 top-1/2 -translate-y-1/2 h-3 w-3 text-gray-400 pointer-events-none" />
                    </div>

                    <button
                        onClick={() => setShowDebtorsOnly(prev => !prev)}
                        className={`shrink-0 h-10 px-4 rounded-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider shadow-sm transition-all ${showDebtorsOnly ? 'bg-red-500 text-white border border-red-600' : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'}`}
                    >
                        <CurrencyDollarIcon className={`h-4 w-4 ${showDebtorsOnly ? 'text-white' : 'text-red-500'}`} />
                        <span>Devedores ({customers.filter(c => c.active !== false && (customerStats.debts.get(c.id) || 0) > 0).length})</span>
                    </button>

                    <button
                        onClick={() => setShowInactive(prev => !prev)}
                        className={`shrink-0 h-10 px-4 rounded-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider shadow-sm transition-all ${showInactive ? 'bg-orange-500 text-white border border-orange-600' : 'bg-gray-100 text-gray-700 border border-gray-200 hover:bg-gray-200'}`}
                    >
                        <EyeSlashIcon className={`h-4 w-4 ${showInactive ? 'text-white' : 'text-orange-500'}`} />
                        <span>Inativos ({customers.filter(c => c.active === false).length})</span>
                    </button>
                </div>

                {permissions?.canCreateCustomer && (
                    <button onClick={() => handleOpenModal()} className="w-full h-12 bg-purple-100 text-purple-700 rounded-xl hover:bg-purple-200 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-widest shadow-md active:scale-[0.98] transition-all">
                        <PlusIcon className="h-5 w-5" /> Adicionar Cliente
                    </button>
                )}
            </div>

            {/* Desktop Header */}
            <div className="hidden md:flex justify-between items-center mb-6 gap-3 bg-white/50 p-2 rounded-2xl border border-gray-100 shadow-sm relative z-50 flex-wrap lg:flex-nowrap">
                <div className="flex items-center gap-2 flex-grow lg:flex-grow-0">
                    <div className="relative min-w-[240px] flex-grow">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><SearchIcon className="h-4 w-4" /></span>
                        <input type="text" placeholder="Buscar cliente..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10 h-10 border rounded-xl w-full bg-white border-gray-200 focus:ring-primary focus:border-primary text-[13px] outline-none transition-all shadow-sm" />
                    </div>

                    <button
                        onClick={() => setCustomerSortOrder(o => o === 'newest' ? 'oldest' : 'newest')}
                        className="h-10 px-3 bg-gray-100 text-gray-600 rounded-xl border border-gray-200 hover:bg-gray-200 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap shadow-sm"
                    >
                        <ArrowsUpDownIcon className="h-4 w-4 text-gray-500" />
                        <span>{customerSortOrder === 'newest' ? 'Recentes' : 'Antigos'}</span>
                    </button>

                    <div className="relative" ref={birthdayDropdownRef}>
                        <button
                            onClick={() => setIsBirthdayDropdownOpen(prev => !prev)}
                            className={`h-10 px-3 rounded-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${birthdayFilter !== 'none' ? 'bg-pink-500 text-white border-pink-600 shadow-sm' : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'}`}
                        >
                            <BirthdayCakeIcon className={`h-4 w-4 ${birthdayFilter !== 'none' ? 'text-white' : 'text-pink-500'}`} />
                            <span>Aniversariantes</span>
                            <ChevronDownIcon className={`h-3 w-3 transition-transform ${isBirthdayDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {isBirthdayDropdownOpen && (
                            <div className="absolute top-full left-0 mt-2 w-40 bg-white rounded-xl shadow-xl border border-gray-100 z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
                                <button onClick={() => { setBirthdayFilter('dia'); setIsBirthdayDropdownOpen(false); }} className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider hover:bg-gray-50 rounded-t-xl transition-colors">Do Dia</button>
                                <button onClick={() => { setBirthdayFilter('semana'); setIsBirthdayDropdownOpen(false); }} className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider hover:bg-gray-50 transition-colors">Da Semana</button>
                                <button onClick={() => { setBirthdayFilter('mês'); setIsBirthdayDropdownOpen(false); }} className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider hover:bg-gray-50 transition-colors">Do Mês</button>
                                <div className="border-t border-gray-100"></div>
                                <button onClick={() => { setBirthdayFilter('none'); setIsBirthdayDropdownOpen(false); }} className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-red-500 hover:bg-red-50 rounded-b-xl transition-colors">Limpar</button>
                            </div>
                        )}
                    </div>

                    <div className="relative" ref={rankingDropdownRef}>
                        <button
                            onClick={() => setIsRankingDropdownOpen(prev => !prev)}
                            className={`h-10 px-3 rounded-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${rankingFilter !== 'none' ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm' : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'}`}
                        >
                            <ChartBarIcon className={`h-4 w-4 ${rankingFilter !== 'none' ? 'text-white' : 'text-indigo-500'}`} />
                            <span>Ranking</span>
                            <ChevronDownIcon className={`h-3 w-3 transition-transform ${isRankingDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {isRankingDropdownOpen && (
                            <div className="absolute top-full left-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 z-[100] animate-in fade-in slide-in-from-top-2 duration-200">
                                <button onClick={() => { setRankingFilter('highest'); setIsRankingDropdownOpen(false); }} className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider hover:bg-gray-50 rounded-t-xl transition-colors">Mais Compram</button>
                                <button onClick={() => { setRankingFilter('lowest'); setIsRankingDropdownOpen(false); }} className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider hover:bg-gray-50 transition-colors">Menos Compram</button>
                                <div className="border-t border-gray-100"></div>
                                <button onClick={() => { setRankingFilter('none'); setIsRankingDropdownOpen(false); }} className="w-full text-left px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-red-500 hover:bg-red-50 rounded-b-xl transition-colors">Limpar</button>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => setShowDebtorsOnly(prev => !prev)}
                        className={`h-10 px-3 rounded-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${showDebtorsOnly ? 'bg-red-600 text-white border-red-700 shadow-sm' : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'}`}
                    >
                        <CurrencyDollarIcon className={`h-4 w-4 ${showDebtorsOnly ? 'text-white' : 'text-red-500'}`} />
                        <span>Devedores ({customers.filter(c => c.active !== false && (customerStats.debts.get(c.id) || 0) > 0).length})</span>
                    </button>

                    <button
                        onClick={() => setShowInactive(prev => !prev)}
                        className={`h-10 px-3 rounded-xl flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border ${showInactive ? 'bg-orange-500 text-white border-orange-600 shadow-sm' : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'}`}
                    >
                        <EyeSlashIcon className={`h-4 w-4 ${showInactive ? 'text-white' : 'text-orange-500'}`} />
                        <span>Inativos ({customers.filter(c => c.active === false).length})</span>
                    </button>
                </div>

                {permissions?.canCreateCustomer && (
                    <button onClick={() => handleOpenModal()} className="h-10 px-5 bg-purple-100 text-purple-700 rounded-xl hover:bg-purple-200 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-wider shadow-sm transition-all active:scale-95 whitespace-nowrap shrink-0">
                        <PlusIcon className="h-5 w-5" /> Adicionar Cliente
                    </button>
                )}
            </div>

            {loading ? <div className="flex justify-center py-8"><SuspenseFallback /></div> : (
                filteredCustomers.length === 0 ? <p className="text-center text-muted py-8">Nenhum cliente encontrado.</p> : (
                    <>
                        {/* Mobile View: Ultra Compact Strip Cards */}
                        <div className="md:hidden space-y-2">
                            {filteredCustomers.slice(0, 100).map(customer => (
                                <div key={customer.id} className="bg-white/60 backdrop-blur-sm p-3 rounded-3xl border border-white/40 shadow-sm relative overflow-hidden">
                                    <div className="flex items-start gap-3">
                                        {/* Avatar Left */}
                                        <div className="relative shrink-0">
                                            {customer.avatarUrl ? (
                                                <img src={customer.avatarUrl} alt={customer.name} className="h-10 w-10 rounded-xl object-cover border border-gray-100" />
                                            ) : (
                                                <div className="h-10 w-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400">
                                                    <UserCircleIcon className="h-6 w-6" />
                                                </div>
                                            )}
                                            {customer.isBlocked && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>}
                                        </div>

                                        {/* Content Middle */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <h3 className="font-bold text-gray-900 truncate text-[13px] sm:text-sm">{customer.name}</h3>
                                                {customer.active === false && (
                                                    <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-xl bg-orange-100 text-orange-700 border border-orange-200 uppercase">Inativo</span>
                                                )}
                                            </div>
                                            {/* Tag + Phone on same line */}
                                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                                {suppliers.some(s => s.name.trim().toLowerCase() === customer.name.trim().toLowerCase()) && (
                                                    <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100">
                                                        Cliente & Fornecedor
                                                    </span>
                                                )}
                                                <span className="text-xs text-gray-500 truncate">{customer.phone || 'Sem telefone'}</span>
                                            </div>

                                            {/* Stats Pills - Inline */}
                                            <div className="flex flex-wrap gap-1.5">
                                                {(customer as any).totalPurchases > 0 && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-50 text-green-700 border border-green-100">
                                                        R$ {formatCurrency((customer as any).totalPurchases).replace('R$', '').trim()}
                                                    </span>
                                                )}
                                                {(customer as any).debt > 0 && (
                                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-100">
                                                        Dev: {formatCurrency((customer as any).debt).replace('R$', '').trim()}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Floating Actions Right Top */}
                                        <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
                                            <div className="flex gap-1.5">
                                                {customer.phone && (
                                                    <a href={getWhatsAppLink(customer.phone)} className="w-6 h-6 flex items-center justify-center rounded bg-green-100 text-green-600 active:bg-green-200">
                                                        <WhatsAppIcon className="w-3.5 h-3.5" />
                                                    </a>
                                                )}
                                                {customer.instagram && (
                                                    <a href={`https://www.instagram.com/${customer.instagram.replace('@', '').trim()}`} className="w-6 h-6 flex items-center justify-center rounded bg-pink-100 text-pink-600 active:bg-pink-200">
                                                        <InstagramIcon className="w-3.5 h-3.5" />
                                                    </a>
                                                )}
                                            </div>
                                            <div className="flex gap-2 pr-0.5 pt-0.5 opacity-40">
                                                {permissions?.canEditCustomer && <button onClick={() => handleOpenModal(customer)}><EditIcon className="w-3.5 h-3.5" /></button>}
                                                {permissions?.canDeleteCustomer && <button onClick={() => setCustomerToDelete(customer)} title="Excluir"><TrashIcon className="w-3.5 h-3.5" /></button>}
                                                {permissions?.canInactivateCustomer && (
                                                    <button onClick={() => setCustomerToInactivate(customer)} title={customer.active === false ? "Reativar" : "Inativar"}>
                                                        {customer.active === false ? <CheckIcon className="w-3.5 h-3.5 text-success" /> : <EyeSlashIcon className="w-3.5 h-3.5" />}
                                                    </button>
                                                )}
                                                {permissions?.canViewCustomerHistory && <button onClick={() => handleViewHistory(customer)} title="Histórico"><ClockIcon className="w-3.5 h-3.5" /></button>}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Desktop View: Table */}
                        <div className="hidden md:flex flex-col overflow-x-auto">
                            <table className="w-full text-sm text-left text-muted min-w-[1000px]">
                                <thead className="text-xs font-bold text-gray-900 uppercase bg-surface-secondary">
                                    <tr>
                                        <th scope="col" className="px-6 py-3">Nome</th>
                                        <th scope="col" className="px-6 py-3">Email</th>
                                        <th scope="col" className="px-6 py-3">Telefone</th>
                                        <th scope="col" className="px-6 py-3">Instagram</th>
                                        <th scope="col" className="px-6 py-3">Aniversário</th>
                                        <th scope="col" className="px-6 py-3 text-right">Total Comprado</th>
                                        <th scope="col" className="px-6 py-3 text-right">Em Aberto</th>
                                        <th scope="col" className="px-6 py-3">Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredCustomers.slice(0, 100).map(customer => (
                                        <tr key={customer.id} className="bg-surface border-b border-border hover:bg-surface-secondary">
                                            <td className="px-6 py-4 font-medium text-primary">
                                                <div className="flex items-center gap-3">
                                                    {customer.avatarUrl ? <img src={customer.avatarUrl} alt={customer.name} className="h-10 w-10 rounded-full object-cover" /> : <UserCircleIcon className="h-10 w-10 text-gray-300" />}
                                                    <div className="flex items-center gap-2">
                                                        <span>{customer.name}</span>
                                                        {customer.active === false && (
                                                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-orange-100 text-orange-800 border border-orange-200">Inativo</span>
                                                        )}
                                                        {customer.isBlocked && (
                                                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-100 text-red-800">Bloqueado</span>
                                                        )}
                                                        {customer.customTag && (
                                                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">{customer.customTag}</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">{customer.email}</td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <span>{customer.phone}</span>
                                                    {customer.phone && (
                                                        <a href={getWhatsAppLink(customer.phone)} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity" title="Abrir WhatsApp">
                                                            <WhatsAppIcon />
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <span>{customer.instagram || '-'}</span>
                                                    {customer.instagram && (
                                                        <a href={`https://www.instagram.com/${customer.instagram.replace('@', '').trim()}`} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity" title="Abrir Instagram">
                                                            <InstagramIcon />
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">{(() => { const d = parseBrazilianDate(customer.birthDate); return d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : 'N/A'; })()}</td>
                                            <td className="px-6 py-4 text-right font-semibold text-success">
                                                {(customer as any).totalPurchases > 0 ? formatCurrency((customer as any).totalPurchases) : '-'}
                                            </td>
                                            <td className="px-6 py-4 text-right font-bold text-red-600">
                                                {(customer as any).debt > 0 ? formatCurrency((customer as any).debt) : '-'}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center space-x-4">
                                                    {permissions?.canViewCustomerHistory && <button onClick={() => handleViewHistory(customer)} className="text-secondary hover:text-primary" title="Ver Histórico"><ClockIcon className="w-5 h-5" /></button>}
                                                    {permissions?.canEditCustomer && <button onClick={() => handleOpenModal(customer)} className="text-secondary hover:text-primary" title="Editar"><EditIcon /></button>}
                                                    {permissions?.canDeleteCustomer && <button onClick={() => setCustomerToDelete(customer)} className="text-secondary hover:text-danger" title="Excluir"><TrashIcon /></button>}
                                                    {permissions?.canInactivateCustomer && (
                                                        <button onClick={() => setCustomerToInactivate(customer)} className={`text-secondary ${customer.active === false ? 'hover:text-success' : 'hover:text-orange-500'}`} title={customer.active === false ? "Reativar" : "Inativar"}>
                                                            {customer.active === false ? <CheckIcon className="w-5 h-5 text-success" /> : <EyeSlashIcon className="w-5 h-5" />}
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )
            )}
        </div>
    );

    const renderSuppliersTab = () => (
        <div className="bg-surface rounded-3xl border border-border p-4 sm:p-6 shadow-sm">
            {/* Mobile Header: Full Width Search & Scrollable Filters */}
            <div className="flex flex-col gap-4 mb-6 md:hidden">
                <div className="relative w-full">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Buscar fornecedor..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="pl-10 h-11 border rounded-xl w-full bg-white border-gray-200 focus:ring-primary focus:border-primary text-[13px] shadow-sm outline-none transition-all"
                    />
                </div>

                <div className="flex gap-2 items-center overflow-x-auto pb-1 no-scrollbar -mx-4 px-4">
                    {permissions?.canCreateSupplier && (
                        <button onClick={() => handleOpenModal()} className="h-10 px-4 bg-gray-800 text-white rounded-xl hover:bg-gray-700 flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-wider shadow-sm active:scale-95 transition-all whitespace-nowrap">
                            <PlusIcon className="h-4 w-4" /> Adicionar
                        </button>
                    )}

                    <button
                        onClick={() => setSupplierSortOrder(o => o === 'newest' ? 'oldest' : 'newest')}
                        className="shrink-0 h-10 px-4 bg-gray-100 text-gray-700 rounded-xl border border-gray-200 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider hover:bg-gray-200 active:bg-gray-300 shadow-sm transition-all whitespace-nowrap"
                    >
                        <ArrowsUpDownIcon className="h-4 w-4 text-gray-500" />
                        {supplierSortOrder === 'newest' ? 'Recentes' : 'Antigos'}
                    </button>
                </div>
            </div>

            {/* Desktop Header */}
            <div className="hidden md:flex justify-between items-center mb-6 gap-3 bg-white/50 p-2 rounded-2xl border border-gray-100 shadow-sm relative z-50 flex-wrap lg:flex-nowrap">
                <div className="flex items-center gap-2 flex-grow lg:flex-grow-0">
                    <div className="relative min-w-[280px] flex-grow">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><SearchIcon className="h-4 w-4" /></span>
                        <input type="text" placeholder="Buscar fornecedor por nome ou CNPJ..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10 h-10 border rounded-xl w-full bg-white border-gray-200 focus:ring-primary focus:border-primary text-[13px] outline-none transition-all shadow-sm" />
                    </div>

                    <button
                        onClick={() => setSupplierSortOrder(o => o === 'newest' ? 'oldest' : 'newest')}
                        className="h-10 px-4 bg-gray-100 text-gray-600 rounded-xl border border-gray-200 hover:bg-gray-200 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap shadow-sm active:scale-95"
                    >
                        <ArrowsUpDownIcon className="h-4 w-4 text-gray-500" />
                        <span>{supplierSortOrder === 'newest' ? 'Recentes' : 'Antigos'}</span>
                    </button>
                </div>

                {permissions?.canCreateSupplier && (
                    <button onClick={() => handleOpenModal()} className="h-10 px-5 bg-gray-800 text-white rounded-xl hover:bg-gray-700 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-wider shadow-sm transition-all active:scale-95 whitespace-nowrap shrink-0">
                        <PlusIcon className="h-5 w-5" /> Adicionar Fornecedor
                    </button>
                )}
            </div>

            {loading ? <div className="flex justify-center py-8"><SpinnerIcon /></div> : (
                filteredSuppliers.length === 0 ? <p className="text-center text-muted py-8">Nenhum fornecedor encontrado.</p> : (
                    <>
                        {/* Mobile View: Ultra Compact Strip Cards */}
                        <div className="md:hidden space-y-2">
                            {filteredSuppliers.map(supplier => (
                                <div key={supplier.id} className="bg-white p-3 rounded-2xl border border-gray-200 shadow-sm relative overflow-hidden">
                                    <div className="flex items-start gap-3">
                                        {/* Avatar Left */}
                                        <div className="relative shrink-0">
                                            {supplier.avatarUrl ? (
                                                <img src={supplier.avatarUrl} alt={supplier.name} className="h-10 w-10 rounded-xl object-cover border border-gray-100" />
                                            ) : (
                                                <div className="h-10 w-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400">
                                                    <UserCircleIcon className="h-6 w-6" />
                                                </div>
                                            )}
                                        </div>

                                        {/* Info Middle */}
                                        <div className="flex-1 min-w-0 pr-14">
                                            <h3 className="font-bold text-gray-900 text-sm truncate">{supplier.name}</h3>
                                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                                {customers.some(c => c.name.trim().toLowerCase() === supplier.name.trim().toLowerCase()) && (
                                                    <span className="px-1.5 py-0.5 text-[9px] font-bold rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100">
                                                        Cliente & Fornecedor
                                                    </span>
                                                )}
                                                <span className="text-xs text-gray-500 truncate">
                                                    {supplier.phone || supplier.email || 'Sem contato'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Floating Actions Right Top */}
                                        <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
                                            <div className="flex gap-1.5">
                                                {supplier.phone && (
                                                    <a href={getWhatsAppLink(supplier.phone)} className="w-6 h-6 flex items-center justify-center rounded bg-green-100 text-green-600 active:bg-green-200 transition-colors">
                                                        <WhatsAppIcon className="w-3.5 h-3.5" />
                                                    </a>
                                                )}
                                            </div>
                                            <div className="flex gap-2 pr-0.5 pt-0.5 opacity-40">
                                                {permissions?.canEditSupplier && <button onClick={() => handleOpenModal(supplier)}><EditIcon className="w-3.5 h-3.5 text-gray-500" /></button>}
                                                {permissions?.canDeleteSupplier && <button onClick={() => setSupplierToDelete(supplier)}><TrashIcon className="w-3.5 h-3.5 text-gray-500" /></button>}
                                                {permissions?.canViewSupplierHistory && <button onClick={() => handleViewSupplierHistory(supplier)}><ClockIcon className="w-3.5 h-3.5 text-gray-500" /></button>}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Desktop View: Table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm text-left text-muted min-w-[1000px]">
                                <thead className="text-xs font-bold text-gray-900 uppercase bg-surface-secondary">
                                    <tr>
                                        <th scope="col" className="px-6 py-3">Fornecedor</th>
                                        <th scope="col" className="px-6 py-3">Tipo</th>
                                        <th scope="col" className="px-6 py-3">Contato</th>
                                        <th scope="col" className="px-6 py-3">CNPJ</th>
                                        <th scope="col" className="px-6 py-3">Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredSuppliers.map(supplier => (
                                        <tr key={supplier.id} className="bg-surface border-b border-border hover:bg-surface-secondary">
                                            <td className="px-6 py-4 font-medium text-primary">
                                                <div className="flex items-center gap-3">
                                                    {supplier.avatarUrl ? <img src={supplier.avatarUrl} alt={supplier.name} className="h-10 w-10 rounded-full object-cover" /> : <UserCircleIcon className="h-10 w-10 text-gray-300" />}
                                                    <span>{supplier.name}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {customers.some(c => c.name.trim().toLowerCase() === supplier.name.trim().toLowerCase()) ? (
                                                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">Cliente & Fornecedor</span>
                                                ) : (
                                                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-700 border border-slate-200">Fornecedor</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    <span>{supplier.phone}</span>
                                                    {supplier.phone && (
                                                        <a href={getWhatsAppLink(supplier.phone)} target="_blank" rel="noopener noreferrer" className="text-green-600 hover:text-green-700" title="WhatsApp">
                                                            <WhatsAppIcon className="h-4 w-4" />
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">{supplier.cnpj}</td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center space-x-4">
                                                    {permissions?.canViewSupplierHistory && <button onClick={() => handleViewSupplierHistory(supplier)} className="text-secondary hover:text-primary" title="Ver Histórico"><ClockIcon className="w-5 h-5" /></button>}
                                                    {permissions?.canEditSupplier && <button onClick={() => handleOpenModal(supplier)} className="text-secondary hover:text-primary"><EditIcon /></button>}
                                                    {permissions?.canDeleteSupplier && <button onClick={() => setSupplierToDelete(supplier)} className="text-secondary hover:text-danger"><TrashIcon /></button>}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )
            )}
        </div>
    );

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-primary">Clientes e Fornecedores</h1>

            <div className="inline-flex items-center gap-1 bg-gray-100 p-1.5 rounded-2xl border border-gray-200 shadow-sm">
                {availableTabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => { setActiveTab(tab.id as any); setSearchTerm(''); }}
                        className={`px-8 py-3 rounded-xl text-[13px] font-black uppercase tracking-widest whitespace-nowrap transition-all duration-300 ${activeTab === tab.id ? 'bg-gray-800 text-white shadow-lg shadow-gray-900/10' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {loading ? <div className="flex justify-center items-center h-full"><SpinnerIcon /></div> : (
                <>
                    {activeTab === 'clientes' && renderCustomersTab()}
                    {activeTab === 'crm' && <CrmKanbanBoard customers={customers} />}
                    {activeTab === 'fornecedores' && renderSuppliersTab()}
                    {availableTabs.length === 0 && <p className="text-center text-muted p-6">Você não tem permissão para acessar esta seção.</p>}
                </>
            )}

            {isModalOpen && <CustomerModal
                entity={editingEntity}
                initialType={activeTab === 'clientes' ? 'Cliente' : 'Fornecedor'}
                onClose={handleCloseModal}
                onSave={handleSaveEntity}
                isSaving={isSaving}
            />}
            {isHistoryOpen && customerForHistory && <PurchaseHistoryModal customer={customerForHistory} sales={customerSales} users={users} onClose={() => { setIsHistoryOpen(false); setCustomerForHistory(null); }} productMap={productMap} onViewSale={setSaleToView} />}
            <ConfirmationModal isOpen={!!customerToDelete} onClose={() => setCustomerToDelete(null)} onConfirm={handleDeleteCustomerConfirm} title="Confirmar Exclusão" message={`Tem certeza que deseja excluir o cliente "${customerToDelete?.name}"? Esta ação não pode ser desfeita.`} />

            {supplierForHistory && <SupplierHistoryModal supplier={supplierForHistory} purchases={supplierPurchases} users={users} products={products} onClose={() => setSupplierForHistory(null)} />}
            <ConfirmationModal isOpen={!!supplierToDelete} onClose={() => setSupplierToDelete(null)} onConfirm={handleDeleteSupplierConfirm} title="Confirmar Exclusão" message={`Tem certeza que deseja excluir o fornecedor "${supplierToDelete?.name}"?`} />
            {saleToView && <SaleDetailModal sale={saleToView} productMap={productMap} customers={customers} users={users} suppliers={suppliers} onClose={() => setSaleToView(null)} />}
            {/* Inactivate Customer Confirmation */}
            <ConfirmationModal
                isOpen={!!customerToInactivate}
                onClose={() => setCustomerToInactivate(null)}
                onConfirm={handleInactivateCustomerConfirm}
                title={customerToInactivate?.active === false ? "Reativar Cliente" : "Inativar Cliente"}
                message={customerToInactivate?.active === false
                    ? `Tem certeza que deseja reativar o cliente "${customerToInactivate?.name}"?`
                    : `Tem certeza que deseja inativar o cliente "${customerToInactivate?.name}"? Ele não aparecerá mais nas listas e buscas do sistema, mas seu histórico será mantido.`
                }
                confirmText={customerToInactivate?.active === false ? "Reativar" : "Inativar"}
                type={customerToInactivate?.active === false ? "success" : "warning"}
            />
        </div>
    );
};

export default CustomersAndSuppliers;
