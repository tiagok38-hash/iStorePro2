
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ComposedChart, BarChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { getProducts, getCustomers, getSales, formatCurrency, getPaymentMethods, getUsers, getServiceOrders, getServices, getSuppliers, getCreditInstallments } from '../services/mockApi.ts';
import { Product, Customer, Sale, PaymentMethodParameter, PermissionSet, User, ServiceOrder, Service, Supplier, CreditInstallment } from '../types.ts';
import { TagIcon, UserIcon, CubeIcon, ChartBarIcon, CurrencyDollarIcon, ClockIcon, CreditCardIcon, PlusIcon, DeviceExchangeIcon, ArchiveBoxIcon, UsersIcon, ShoppingCartIcon, EyeIcon, EyeSlashIcon, WrenchIcon, PackageIcon, TrendingUpIcon, BoltIcon } from '../components/icons.tsx';
import { useUser } from '../contexts/UserContext.tsx';
import { SuspenseFallback } from '../components/GlobalLoading.tsx';
import SaleDetailModal from '../components/SaleDetailModal.tsx';
import { calculateOSProfit } from '../utils/formatters.ts';
import { formatDateBR, formatTimeBR } from '../utils/dateUtils.ts';

// --- Permission Guard ---
const getPermissionForRoute = (to: string, permissions: PermissionSet | null): boolean => {
    if (!permissions) return false;
    const path = to.split('?')[0];
    switch (path) {
        case '/vendas': return !!permissions.canAccessVendas;
        case '/products': return !!permissions.canAccessEstoque;
        case '/customers': return !!permissions.canAccessClientes;
        case '/reports': return !!permissions.canAccessRelatorios;
        default: return true;
    }
};

const getChartLabels = (period: string, startDate: Date, endDate: Date) => {
    if (['today', 'yesterday', 'day_before', 'day'].includes(period)) {
        return Array.from({ length: 24 }, (_, i) => `${i}h`);
    } else if (period === 'year') {
        return ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
    } else if (period === 'week') {
        return ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((_, i) => {
            const d = new Date(startDate);
            d.setDate(d.getDate() + i);
            return ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][d.getDay()];
        });
    } else {
        const days = Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
        const startD = new Date(startDate);
        return Array.from({ length: days + 1 }, (_, i) => {
            const d = new Date(startD);
            d.setDate(d.getDate() + i);
            return `${d.getDate()}`;
        });
    }
};

const getChartKey = (date: Date, period: string) => {
    if (['today', 'yesterday', 'day_before', 'day'].includes(period)) return `${date.getHours()}h`;
    if (period === 'year') return ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"][date.getMonth()];
    if (period === 'week') return ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][date.getDay()];
    return `${date.getDate()}`;
};

const ProtectedLink: React.FC<{
    to: string;
    className?: string;
    children: React.ReactNode;
    permissions: PermissionSet | null;
    onDenied: () => void;
}> = ({ to, className, children, permissions, onDenied }) => {
    const navigate = useNavigate();
    const handleClick = (e: React.MouseEvent) => {
        e.preventDefault();
        if (getPermissionForRoute(to, permissions)) {
            navigate(to);
        } else {
            onDenied();
        }
    };
    return (
        <a href={to} onClick={handleClick} className={className}>
            {children}
        </a>
    );
};

const PeakSalesBanner: React.FC<{ peakInfo: { day: string; hourRange: string; revenue: number; salesCount: number } | null }> = React.memo(({ peakInfo }) => (
    <Link to="/reports?tab=vendas" className="bg-purple-100/90 text-purple-900 hover:bg-purple-200/90 text-xs sm:text-sm font-black px-4 py-2 rounded-2xl flex items-center gap-2 border border-purple-200/80 shadow-sm flex-1 justify-center transition-all group">
        <span className="flex h-2 w-2 relative shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-600"></span>
        </span>
        <span className="font-extrabold tracking-tight">
            {peakInfo ? (
                <>
                    Pico de Vendas: <span className="text-purple-700 font-black">{peakInfo.day} às {peakInfo.hourRange}</span> — {formatCurrency(peakInfo.revenue)}
                </>
            ) : (
                <span>Analisa Horários de Pico...</span>
            )}
        </span>
    </Link>
));

const LowStockBanner: React.FC<{ count: number; isPrivacyMode?: boolean }> = React.memo(({ count, isPrivacyMode }) => (
    <Link to="/reports?tab=estoque&filter=low_stock" className="bg-red-100 text-red-700 text-sm font-black px-4 py-2 rounded-2xl flex items-center gap-2 hover:bg-red-200 transition-all border border-red-200 shadow-sm flex-1 justify-center">
        <TagIcon className="h-4 w-4" />
        <span className="font-bold text-center">Produtos com estoque baixo: {isPrivacyMode ? '***' : count}</span>
    </Link>
));

const FinancialDiscrepancyBanner: React.FC<{ count: number; isPrivacyMode?: boolean }> = React.memo(({ count, isPrivacyMode }) => (
    <Link to="/vendas?filter=discrepancy" className="bg-orange-100 text-orange-800 text-sm font-black px-4 py-2 rounded-2xl flex items-center gap-2 hover:bg-orange-200 transition-all border border-orange-300 shadow-sm flex-1 justify-center animate-pulse">
        <CurrencyDollarIcon className="h-4 w-4" />
        <span className="font-bold text-center">Atenção: {isPrivacyMode ? '***' : count} vendas com divergência financeira</span>
    </Link>
));

// --- Status badge config para OS em aberto ---
const OS_STATUS_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
    'Orçamento': { bg: 'bg-blue-50 border-blue-100',     text: 'text-blue-700',    dot: 'bg-blue-400'    },
    'Análise':   { bg: 'bg-purple-50 border-purple-100', text: 'text-purple-700',  dot: 'bg-purple-400'  },
    'Aprovado':  { bg: 'bg-emerald-50 border-emerald-100', text: 'text-emerald-700', dot: 'bg-emerald-400' },
    'Em Reparo': { bg: 'bg-amber-50 border-amber-100',   text: 'text-amber-700',   dot: 'bg-amber-400'   },
    'Pronto':    { bg: 'bg-green-50 border-green-100',   text: 'text-green-700',   dot: 'bg-green-500'   },
};
const FALLBACK_STATUS_STYLE = { bg: 'bg-gray-50 border-gray-100', text: 'text-gray-600', dot: 'bg-gray-400' };
const getOSStatusStyle = (status: string) => OS_STATUS_STYLES[status] ?? FALLBACK_STATUS_STYLE;

// Status que indicam OS finalizada/cancelada (não aparecem no card OS em Aberto)
const OS_CLOSED_STATUSES = ['Entregue e Faturado', 'Concluído', 'Cancelada', 'Cancelado'] as const;

const OpenServiceOrdersCard: React.FC<{ serviceOrders: ServiceOrder[]; isPrivacyMode?: boolean; to?: string }> = React.memo(({ serviceOrders, isPrivacyMode, to }) => {
    const navigate = useNavigate();

    const openOrders = useMemo(() => {
        return serviceOrders
            .filter(os => !(OS_CLOSED_STATUSES as readonly string[]).includes(os.status))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [serviceOrders]);

    const recentOrders = useMemo(() => openOrders.slice(0, 10), [openOrders]);

    return (
        <div
            className={`p-5 card-premium flex flex-col h-full group ${to ? 'hover:scale-[1.01] hover:-translate-y-0.5 cursor-pointer' : ''}`}
            onClick={() => to && navigate(to)}
        >
            <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-amber-50 text-amber-600 rounded-xl shadow-sm">
                        <WrenchIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-secondary uppercase tracking-wider">OS em Aberto</h3>
                        <p className="text-2xl font-black text-gray-800 tracking-tight mt-0.5">{isPrivacyMode ? '***' : openOrders.length}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={(e) => { e.stopPropagation(); navigate('/service-orders/new'); }}
                        className="flex items-center gap-1 text-[10px] font-black tracking-widest text-gray-700 bg-gray-200 border border-gray-300 px-3 py-1.5 rounded-xl hover:bg-gray-300 transition-all uppercase"
                    >
                        <PlusIcon className="h-3 w-3" />
                        Nova OS
                    </button>
                    <button
                        onClick={(e) => { e.stopPropagation(); navigate('/service-orders/list?quickOS=1'); }}
                        className="flex items-center gap-1 text-[10px] font-black tracking-widest text-amber-800 bg-amber-200 border border-amber-300 px-3 py-1.5 rounded-xl hover:bg-amber-300 transition-all uppercase"
                    >
                        <BoltIcon className="h-3 w-3 fill-amber-600" />
                        OS Rápida
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar" style={{ minHeight: '75px', maxHeight: '200px' }}>
                {recentOrders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                        <WrenchIcon className="w-8 h-8 text-gray-300 mb-2" />
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Nenhuma OS em aberto</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-2">
                        {recentOrders.map(os => {
                            const style = getOSStatusStyle(os.status);
                            return (
                                <div
                                    key={os.id}
                                    className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 hover:bg-white transition-all hover:shadow-sm hover:scale-[1.01] cursor-pointer"
                                    onClick={(e) => { e.stopPropagation(); navigate(`/service-orders/${os.id}`); }}
                                >
                                    <div className="flex justify-between items-center mb-1.5">
                                        <span className="text-[11px] font-black text-amber-600 uppercase tracking-wider">#{os.displayId}</span>
                                        <span className="text-[9px] font-bold text-gray-400">{new Date(os.createdAt).toLocaleDateString('pt-BR')}</span>
                                    </div>
                                    <p className="text-[11px] font-black text-gray-800 truncate leading-tight">{os.deviceModel}</p>
                                    <p className="text-[10px] text-gray-500 truncate font-medium mt-0.5 mb-2">{os.customerName}</p>
                                    <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${style.bg}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                                        <span className={`text-[9px] font-black uppercase tracking-wider ${style.text}`}>{os.status}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
});


const ServiceOrderProfitCard: React.FC<{ serviceOrders: ServiceOrder[]; services: Service[]; products: Product[]; isPrivacyMode?: boolean; to?: string }> = React.memo(({ serviceOrders, services, products, isPrivacyMode, to }) => {
    const navigate = useNavigate();
    const [period, setPeriod] = useState<'today' | 'yesterday' | 'day_before' | 'week' | 'month'>('today');

    const metrics = useMemo(() => {
        const now = new Date();
        let startDate: Date;
        let endDate: Date;

        switch (period) {
            case 'today':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
                break;
            case 'yesterday':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59);
                break;
            case 'day_before':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2, 23, 59, 59);
                break;
            case 'week':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
                break;
            case 'month':
            default:
                startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
        }

        // Projeção baseada na média diária dos meses anteriores do ano atual
        // Base: 01/jan/ano até último dia do mês anterior
        const isFinishedOS = (os: ServiceOrder) =>
            os.status === 'Entregue e Faturado' || os.status === 'Concluído';

        const yearStart          = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
        const prevMonthEnd       = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59); // último dia do mês anterior
        const hasPrevMonthData   = now.getMonth() > 0; // só calcula se já passou pelo menos 1 mês no ano
        const daysInBaseWindow   = hasPrevMonthData
            ? Math.round((prevMonthEnd.getTime() - yearStart.getTime()) / (1000 * 60 * 60 * 24)) + 1
            : now.getDate(); // fallback: usa dias passados do mês atual se for janeiro
        const daysInCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

        const baseWindowStart = hasPrevMonthData ? yearStart : new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
        const baseWindowEnd   = hasPrevMonthData ? prevMonthEnd : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

        const basePeriodProfit = serviceOrders
            .filter(os => isFinishedOS(os)
                && new Date(os.exitDate || os.updatedAt || os.createdAt) >= baseWindowStart
                && new Date(os.exitDate || os.updatedAt || os.createdAt) <= baseWindowEnd)
            .reduce((sum, os) => sum + calculateOSProfit(os), 0);

        const dailyAvg = daysInBaseWindow > 0 ? basePeriodProfit / daysInBaseWindow : 0;
        const projectionDaysMap: Record<string, number> = { today: 1, yesterday: 1, day_before: 1, week: 7, month: daysInCurrentMonth };
        const projectedProfit = dailyAvg * (projectionDaysMap[period] ?? 1);

        const validOS = serviceOrders.filter(os =>
            isFinishedOS(os)
            && new Date(os.exitDate || os.updatedAt || os.createdAt) >= startDate
            && new Date(os.exitDate || os.updatedAt || os.createdAt) <= endDate
        );

        const serviceMap = services.reduce((acc, s) => { acc[s.id] = s; return acc; }, {} as Record<string, Service>);
        const productMap = products.reduce((acc, p) => { acc[p.id] = p; return acc; }, {} as Record<string, Product>);

        const labels = getChartLabels(period, startDate, endDate);
        const profitByPoint: Record<string, number> = {};
        labels.forEach(l => { profitByPoint[l] = 0; });

        let totalRevenue = 0;
        let totalCost    = 0;

        validOS.forEach(os => {
            const osRevenue = os.total || (os.subtotal - os.discount);
            let osCost = 0;

            os.items.forEach(item => {
                const refId = (item as any).catalogItemId || item.id;
                if (item.cost != null) {
                    osCost += item.cost * item.quantity;
                } else if (item.type === 'service') {
                    osCost += (serviceMap[refId]?.cost || 0) * item.quantity;
                } else {
                    const p = productMap[refId];
                    if (p) osCost += ((p.costPrice || 0) + (p.additionalCostPrice || 0)) * item.quantity;
                }
            });

            totalRevenue += osRevenue;
            totalCost    += osCost;

            const key = getChartKey(new Date(os.exitDate || os.updatedAt || os.createdAt), period);
            if (profitByPoint[key] !== undefined) profitByPoint[key] += osRevenue - osCost;
        });

        return {
            profit: totalRevenue - totalCost,
            revenue: totalRevenue,
            count: validOS.length,
            chartData: labels.map(l => ({ name: l, value: profitByPoint[l] })),
            projectedProfit,
        };
    }, [serviceOrders, services, products, period]);

    const osGoalPct = metrics.projectedProfit > 0 ? (metrics.profit / metrics.projectedProfit) * 100 : 0;

    return (
        <div
            className={`p-5 card-premium flex flex-col h-full group ${to ? 'hover:scale-[1.01] hover:-translate-y-0.5 cursor-pointer' : ''}`}
            onClick={() => to && navigate(to)}
        >
            <div className="flex flex-row justify-between items-start mb-4 gap-4">
                <div className="flex items-center gap-4 min-w-0">
                    <div className={`p-3 rounded-xl shadow-sm shrink-0 transition-colors duration-300 ${metrics.profit < 0 ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        <TrendingUpIcon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-[10px] sm:text-xs font-black text-secondary uppercase tracking-wider">Lucro em OS</h3>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <p className={`text-base sm:text-lg lg:text-xl font-black tracking-tight whitespace-nowrap ${metrics.profit < 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                                {isPrivacyMode ? 'R$ ****' : formatCurrency(metrics.profit)}
                            </p>
                            {!isPrivacyMode && metrics.projectedProfit > 0 && (
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border shadow-2xs shrink-0 ${metrics.profit < 0 ? 'text-red-700 bg-red-50 border-red-200' : 'text-emerald-700 bg-emerald-50 border-emerald-200'}`}>
                                    {osGoalPct.toFixed(0)}% da meta
                                </span>
                            )}
                        </div>
                        {!isPrivacyMode && (
                            <p className="text-[11px] font-bold text-gray-400 mt-1 whitespace-nowrap" title="Projeção baseada na média diária dos meses anteriores do ano atual (01/jan até último dia do mês anterior)">
                                Projetado: <span className="text-gray-700 font-bold">{formatCurrency(metrics.projectedProfit)}</span>
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0 mt-1">
                    <select
                        value={period}
                        onChange={(e) => { e.stopPropagation(); setPeriod(e.target.value as any); }}
                        className="text-[10px] font-black tracking-widest text-gray-500 bg-gray-50 border border-gray-100 px-3 py-1.5 rounded-xl hover:bg-gray-100 outline-none transition-all uppercase cursor-pointer"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <option value="today">Hoje</option>
                        <option value="yesterday">Ontem</option>
                        <option value="day_before">Anteontem</option>
                        <option value="week">Semana</option>
                        <option value="month">Mês</option>
                    </select>
                    {to && (
                        <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 shadow-sm" title="Ver detalhes">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-1 min-h-[80px] -mx-2">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={metrics.chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                        <defs>
                            <linearGradient id="colorProfitOS" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={metrics.profit < 0 ? "#ef4444" : "#10b981"} stopOpacity={0.4} />
                                <stop offset="70%" stopColor={metrics.profit < 0 ? "#ef4444" : "#10b981"} stopOpacity={0.08} />
                                <stop offset="100%" stopColor={metrics.profit < 0 ? "#ef4444" : "#10b981"} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <XAxis 
                            dataKey="name" 
                            hide={false} 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: '#94a3b8', fontSize: 8, fontWeight: 'bold' }}
                            interval={period === 'month' ? 4 : (['today', 'yesterday', 'day_before'].includes(period) ? 3 : 0)}
                        />
                        <Tooltip
                            cursor={{ stroke: metrics.profit < 0 ? "#ef4444" : "#10b981", strokeWidth: 1, strokeDasharray: '4 4' }}
                            content={<ProfitTooltip period={period === 'today' ? 'day' : period === 'yesterday' ? 'yesterday' : period} />}
                        />
                        <Area
                            type="monotone"
                            dataKey="value"
                            stroke={metrics.profit < 0 ? "#ef4444" : "#10b981"}
                            fillOpacity={1}
                            fill="url(#colorProfitOS)"
                            strokeWidth={3}
                            dot={false}
                            activeDot={{ r: 5, strokeWidth: 0, fill: metrics.profit < 0 ? "#ef4444" : "#10b981" }}
                            animationDuration={1500}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 gap-3">
                <div className="bg-gray-50/70 p-3 rounded-2xl border border-gray-100 flex flex-col justify-center min-h-[58px]">
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 leading-none">Faturamento</p>
                    <p className="text-xs font-black text-gray-700 leading-none">{isPrivacyMode ? 'R$ ****' : formatCurrency(metrics.revenue)}</p>
                </div>
                <div className="bg-gray-50/70 p-3 rounded-2xl border border-gray-100 flex flex-col justify-center min-h-[58px]">
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 leading-none">Total de OS</p>
                    <p className="text-xs font-black text-gray-700 leading-none">{isPrivacyMode ? '***' : metrics.count}</p>
                </div>
            </div>
        </div>
    );
});

const LowStockBulkProductsCard: React.FC<{ products: Product[]; isPrivacyMode?: boolean; to?: string }> = React.memo(({ products, isPrivacyMode, to }) => {
    const navigate = useNavigate();

    const lowStockBulk = useMemo(() => {
        const groupedMap = new Map<string, Product>();
        const finalResults: Product[] = [];

        products.forEach(p => {
            const isUnique = !!((p.serialNumber || '').trim() || (p.imei1 || '').trim() || (p.imei2 || '').trim());
            const hasVariations = p.variations && p.variations.length > 0;

            if (isUnique || hasVariations) {
                finalResults.push(p);
            } else {
                const key = `${p.model}|${p.brand}|${p.color}|${p.storage}|${p.condition}|${p.warranty}|${p.price}-${p.costPrice || 0}-${p.wholesalePrice || 0}|${p.supplierId}|${p.storageLocation}`;
                const existing = groupedMap.get(key);
                if (!existing) groupedMap.set(key, { ...p });
                else existing.stock += p.stock;
            }
        });

        const combinedList = [...finalResults, ...Array.from(groupedMap.values())];

        return combinedList.filter(p => {
            const isUnique = !!((p.serialNumber || '').trim() || (p.imei1 || '').trim() || (p.imei2 || '').trim());
            return !isUnique && p.stock <= (p.minimumStock || 0);
        }).sort((a, b) => (a.stock / (a.minimumStock || 1)) - (b.stock / (b.minimumStock || 1)));
    }, [products]);

    const recentItems = useMemo(() => lowStockBulk.slice(0, 5), [lowStockBulk]);

    return (
        <div
            className={`p-5 card-premium flex flex-col h-full group ${to ? 'hover:scale-[1.01] hover:-translate-y-0.5 cursor-pointer' : ''}`}
            onClick={() => to && navigate(to)}
        >
            <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-red-50 text-red-600 rounded-xl shadow-sm">
                        <PackageIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-secondary uppercase tracking-wider">Produtos Lote em baixa</h3>
                        <p className="text-2xl font-black text-gray-800 tracking-tight mt-0.5">{isPrivacyMode ? '***' : lowStockBulk.length}</p>
                    </div>
                </div>
                {to && (
                    <button className="text-[10px] font-black tracking-widest text-red-600 bg-red-50 border border-red-100 px-3 py-1.5 rounded-xl hover:bg-red-100 transition-all uppercase">Repor</button>
                )}
            </div>

            <div className="space-y-2 flex-1 overflow-y-auto max-h-[120px] pr-1 custom-scrollbar" style={{ minHeight: "75px" }}>
                {recentItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                        <PackageIcon className="w-8 h-8 text-gray-300 mb-2" />
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Estoque OK</p>
                    </div>
                ) : (
                    recentItems.map(p => (
                        <div key={p.id} className="p-3 bg-red-50/30 hover:bg-white rounded-xl border border-red-100/50 transition-all">
                            <div className="flex justify-between items-center mb-1">
                                <p className="text-xs font-black text-gray-800 truncate flex-1 pr-2">{p.model}</p>
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${p.stock <= 0 ? 'bg-red-500 text-white' : 'bg-red-100 text-red-700'}`}>
                                    {isPrivacyMode ? '***' : p.stock} un
                                </span>
                            </div>
                            <div className="flex justify-between items-center text-[9px] font-bold text-gray-400 uppercase tracking-wider">
                                <span>Mínimo: {p.minimumStock} un</span>
                                <span className="text-red-500">Repor urgente</span>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
});


const ProfitTooltip: React.FC<any> = ({ active, payload, label, period }) => {
    if (active && payload && payload.length) {
        const formattedLabel = (() => {
            if (!label) return '';
            const labelStr = label.toString();

            if (labelStr.endsWith('h')) return `Hora: ${labelStr}`;
            if (period === 'day' || period === 'yesterday') return `Hora: ${labelStr}h`;

            if (['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'].includes(labelStr)) return `Mês: ${labelStr}`;

            if (/^\d{1,2}$/.test(labelStr)) return `Dia: ${labelStr}`;
            return labelStr;
        })();

        const isNegative = payload[0].value < 0;

        return (
            <div className="bg-white/95 backdrop-blur-md p-3.5 rounded-2xl shadow-[0_10px_30px_-5px_rgba(0,0,0,0.12)] border border-gray-100 animate-fade-in">
                <div className="flex items-center justify-between gap-3 border-b border-gray-100 pb-2 mb-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                        <ClockIcon className="w-3 h-3 text-indigo-500" /> {formattedLabel}
                    </span>
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${isNegative ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        {isNegative ? 'Prejuízo' : 'Lucro'}
                    </span>
                </div>
                <div className="flex items-center gap-2.5">
                    <div className={`w-2.5 h-2.5 rounded-full shadow-xs ${isNegative ? 'bg-red-500 shadow-red-200' : 'bg-emerald-500 shadow-emerald-200'}`}></div>
                    <span className={`text-sm font-black tracking-tight ${isNegative ? 'text-red-600' : 'text-gray-900'}`}>
                        {formatCurrency(payload[0].value)}
                    </span>
                </div>
            </div>
        );
    }
    return null;
};

const ProfitCard: React.FC<{ sales: Sale[]; products: Product[]; className?: string; isPrivacyMode?: boolean; to?: string; permissions?: PermissionSet | null; onDenied?: () => void }> = React.memo(({ sales, products, className, isPrivacyMode, to, permissions, onDenied }) => {
    const navigate = useNavigate();
    const [period, setPeriod] = useState<'day' | 'yesterday' | 'week' | 'month' | 'year'>('day');

    const handleNavigate = () => {
        if (!to) return;
        if (permissions && !getPermissionForRoute(to, permissions)) { onDenied?.(); return; }
        navigate(to);
    };

    const { totalProfit, totalRevenue, chartData, projectedProfit } = useMemo(() => {
        const now = new Date();
        let startDate: Date;
        let endDate: Date;

        switch (period) {
            case 'yesterday':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
                break;
            case 'week': {
                const day = now.getDay();
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day, 0, 0, 0, 0);
                endDate   = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 6, 23, 59, 59, 999);
                break;
            }
            case 'month':
                startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
                break;
            case 'year':
                startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
                break;
            case 'day':
            default:
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
                endDate   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        }

        const productMap = products.reduce((acc, p) => { acc[p.id] = p; return acc; }, {} as Record<string, Product>);

        const getSaleCost = (sale: Sale) =>
            sale.items.reduce((sum, item) => {
                const snapshotCost = item.costPrice != null
                    ? (item.costPrice + ((item as any).additionalCostPrice || 0))
                    : undefined;
                const p = productMap[item.productId];
                const fallback = (p?.costPrice || 0) + (p?.additionalCostPrice || 0);
                return sum + (snapshotCost ?? fallback) * item.quantity;
            }, 0);

        // Projeção baseada na média diária dos meses anteriores do ano atual
        // Base: 01/jan/ano até último dia do mês anterior
        const yearStart          = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
        const prevMonthEnd       = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999); // último dia do mês anterior
        const hasPrevMonthData   = now.getMonth() > 0; // só calcula se já passou pelo menos 1 mês no ano
        const daysInBaseWindow   = hasPrevMonthData
            ? Math.round((prevMonthEnd.getTime() - yearStart.getTime()) / (1000 * 60 * 60 * 24)) + 1
            : now.getDate(); // fallback: usa dias passados do mês atual se for janeiro
        const daysInCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

        const baseWindowStart = hasPrevMonthData ? yearStart : new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
        const baseWindowEnd   = hasPrevMonthData ? prevMonthEnd : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        const basePeriodProfit = sales
            .filter(s => s.status !== 'Cancelada' && new Date(s.date) >= baseWindowStart && new Date(s.date) <= baseWindowEnd)
            .reduce((sum, sale) => sum + sale.total - getSaleCost(sale), 0);

        const dailyAvg = daysInBaseWindow > 0 ? basePeriodProfit / daysInBaseWindow : 0;
        const projectionDaysMap: Record<string, number> = { day: 1, yesterday: 1, week: 7, month: daysInCurrentMonth, year: 365 };
        const projectedProfit = dailyAvg * (projectionDaysMap[period] ?? 1);

        const validSales = sales.filter(s =>
            s.status !== 'Cancelada' && new Date(s.date) >= startDate && new Date(s.date) <= endDate
        );

        const labels = getChartLabels(period, startDate, endDate);
        const profitByPoint: Record<string, number> = {};
        labels.forEach(l => { profitByPoint[l] = 0; });

        let totalProfit  = 0;
        let totalRevenue = 0;

        validSales.forEach(sale => {
            const cost   = getSaleCost(sale);
            const profit = sale.total - cost;
            totalProfit  += profit;
            totalRevenue += sale.total;
            const key = getChartKey(new Date(sale.date), period);
            if (profitByPoint[key] !== undefined) profitByPoint[key] += profit;
        });

        return {
            totalProfit,
            totalRevenue,
            chartData: labels.map(l => ({ name: l, value: profitByPoint[l] })),
            projectedProfit,
        };
    }, [sales, products, period]);

    const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;
    const profitGoalPct = projectedProfit > 0 ? (totalProfit / projectedProfit) * 100 : 0;

    return (
        <div 
            className={`p-5 card-premium flex flex-col h-full justify-between transition-all duration-300 group ${to ? 'hover:scale-[1.01] hover:-translate-y-0.5 cursor-pointer' : ''} ${className || ''}`}
            onClick={() => to && handleNavigate()}
        >
            <div className="flex flex-row justify-between items-start mb-4 gap-4">
                <div className="flex items-center gap-4 w-full xl:w-auto">
                    <div className={`p-3 rounded-xl shadow-sm shrink-0 transition-colors duration-300 ${totalProfit < 0 ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                        <CurrencyDollarIcon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h3 className="text-[10px] sm:text-xs font-black text-secondary uppercase tracking-wider">Lucro Estimado</h3>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <p className={`text-base sm:text-lg lg:text-xl font-black tracking-tight whitespace-nowrap ${totalProfit < 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                                {isPrivacyMode ? 'R$ ****' : formatCurrency(totalProfit)}
                            </p>
                            {!isPrivacyMode && projectedProfit > 0 && (
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border shadow-2xs shrink-0 ${totalProfit < 0 ? 'text-red-700 bg-red-50 border-red-200' : 'text-emerald-700 bg-emerald-50 border-emerald-200'}`}>
                                    {profitGoalPct.toFixed(0)}% da meta
                                </span>
                            )}
                        </div>
                        {!isPrivacyMode && (
                            <p className="text-[11px] font-bold text-gray-400 mt-1 whitespace-nowrap" title="Projeção baseada na média diária dos meses anteriores do ano atual (01/jan até último dia do mês anterior)">
                                Projetado: <span className="text-gray-700 font-bold">{formatCurrency(projectedProfit)}</span>
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0 mt-1">
                    <select
                        value={period}
                        onChange={(e) => setPeriod(e.target.value as any)}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[10px] font-black tracking-widest text-gray-500 bg-gray-50 border border-gray-100 px-3 py-1.5 rounded-xl hover:bg-gray-100 outline-none transition-all uppercase cursor-pointer"
                    >
                        <option value="day">Hoje</option>
                        <option value="yesterday">Ontem</option>
                        <option value="week">Semana</option>
                        <option value="month">Mês</option>
                        <option value="year">Ano</option>
                    </select>
                    {to && (
                        <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 transition-all shadow-sm" title="Ver vendas">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex-1 mt-4" style={{ minHeight: '80px' }}>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                        <defs>
                            <linearGradient id="colorProfitEstimated" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={totalProfit < 0 ? "#ef4444" : "#10b981"} stopOpacity={0.4} />
                                <stop offset="70%" stopColor={totalProfit < 0 ? "#ef4444" : "#10b981"} stopOpacity={0.08} />
                                <stop offset="100%" stopColor={totalProfit < 0 ? "#ef4444" : "#10b981"} stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <XAxis 
                            dataKey="name" 
                            hide={false} 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{ fill: '#94a3b8', fontSize: 8, fontWeight: 'bold' }}
                            interval={period === 'month' ? 4 : (period === 'day' || period === 'yesterday' ? 3 : 0)}
                        />
                        <Tooltip
                            cursor={{ stroke: totalProfit < 0 ? "#ef4444" : "#10b981", strokeWidth: 1, strokeDasharray: '4 4' }}
                            content={<ProfitTooltip period={period} />}
                        />
                        <Area 
                            type="monotone" 
                            dataKey="value" 
                            stroke={totalProfit < 0 ? "#ef4444" : "#10b981"} 
                            fillOpacity={1} 
                            fill="url(#colorProfitEstimated)" 
                            strokeWidth={3} 
                            dot={false}
                            activeDot={{ r: 5, strokeWidth: 0, fill: totalProfit < 0 ? "#ef4444" : "#10b981" }}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 gap-3">
                <div className={`p-3 rounded-2xl border border-gray-100 flex flex-col justify-center min-h-[58px] ${totalProfit < 0 ? 'bg-red-50/70 border-red-100' : 'bg-emerald-50/70 border-emerald-100'}`}>
                    <p className={`text-[9px] font-black uppercase tracking-widest mb-1 leading-none ${totalProfit < 0 ? 'text-red-400' : 'text-emerald-400'}`}>Margem</p>
                    <p className={`text-xs font-black leading-none ${totalProfit < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{profitMargin.toFixed(1)}%</p>
                </div>
                <div className="bg-gray-50/70 p-3 rounded-2xl border border-gray-100 flex flex-col justify-center min-h-[58px]">
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 leading-none">Faturamento</p>
                    <p className="text-xs font-black text-gray-700 leading-none">{isPrivacyMode ? 'R$ ****' : formatCurrency(totalRevenue)}</p>
                </div>
            </div>
        </div>
    );
});

const SalesByDayCard: React.FC<{ sales: Sale[]; customers: Customer[]; products: Product[]; users: User[]; suppliers: Supplier[]; className?: string; isPrivacyMode?: boolean; to?: string; permissions?: PermissionSet | null; onDenied?: () => void }> = React.memo(({ sales, customers, products, users, suppliers, className, isPrivacyMode, to, permissions, onDenied }) => {
    const navigate = useNavigate();
    const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

    const handleNavigate = () => {
        if (!to) return;
        if (permissions && !getPermissionForRoute(to, permissions)) { onDenied?.(); return; }
        navigate(to);
    };

    const productMap = useMemo(() => products.reduce((acc, p) => {
        acc[p.id] = p;
        return acc;
    }, {} as Record<string, Product>), [products]);

    const customerMap = useMemo(() => customers.reduce((acc, c) => {
        acc[c.id] = c.name;
        return acc;
    }, {} as Record<string, string>), [customers]);

    const todaysSalesList = useMemo(() => {
        const todayStr = new Date().toDateString();
        return sales.filter(s => new Date(s.date).toDateString() === todayStr && s.status !== 'Cancelada');
    }, [sales]);

    const todaysSummary = useMemo(() => {
        const total = todaysSalesList.reduce((sum, s) => sum + s.total, 0);
        const count = todaysSalesList.length;
        return { total, count };
    }, [todaysSalesList]);

    const getPaymentBadges = (sale: Sale) => {
        const methods = [...new Set(sale.payments.map(p => p.method))];
        return methods.slice(0, 2).map(m => {
            const colors: Record<string, string> = {
                'Pix': 'bg-green-100 text-green-700',
                'Dinheiro': 'bg-yellow-100 text-yellow-700',
                'Débito': 'bg-blue-100 text-blue-700',
                'Crédito': 'bg-purple-100 text-purple-700',
                'Aparelho na Troca': 'bg-orange-100 text-orange-700',
                'Crediário': 'bg-red-100 text-red-700',
            };
            return { method: m, color: colors[m] || 'bg-gray-100 text-gray-700' };
        });
    };

    return (
        <>
            <div
                className={`p-6 card-premium h-full flex flex-col group ${to ? 'hover:shadow-[0_12px_40px_rgba(0,0,0,0.18)] hover:scale-[1.01] hover:-translate-y-0.5 cursor-pointer' : ''} ${className || ''}`}
                onClick={handleNavigate}
            >
                <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl shadow-sm">
                            <ClockIcon className="h-6 w-6" />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-secondary uppercase tracking-wider">Vendas de Hoje</h3>
                            <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-2xl font-black text-gray-800 tracking-tight">{isPrivacyMode ? 'R$ ****' : formatCurrency(todaysSummary.total)}</span>
                            </div>
                        </div>
                    </div>
                    {todaysSummary.count > 0 && (
                        <span className="text-xs bg-indigo-50 text-indigo-600 px-3 py-1 rounded-full font-bold border border-indigo-100">
                            {todaysSummary.count} {todaysSummary.count === 1 ? 'venda' : 'vendas'}
                        </span>
                    )}
                </div>
                {todaysSalesList.length === 0 ? (
                    <div className="flex flex-col items-center justify-center flex-1 text-center py-8">
                        <ShoppingCartIcon className="w-12 h-12 text-border" />
                        <p className="mt-2 font-semibold">Nenhuma venda ainda...</p>
                        <p className="text-sm text-muted">Aqui você verá suas vendas de hoje.</p>
                    </div>
                ) : (
                    <div className="overflow-y-auto flex-1 space-y-2 custom-scrollbar max-h-72 pr-1">
                        {todaysSalesList.map(sale => (
                            <div key={sale.id} className="p-3 bg-surface-secondary rounded-xl border border-border hover:border-accent transition-colors group/item relative">
                                <div className="flex justify-between items-start mb-2">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-accent text-sm">#{sale.id}</span>
                                        <span className="text-xs text-muted bg-white px-2 py-0.5 rounded">
                                            {new Date(sale.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-primary text-lg">{isPrivacyMode ? 'R$ ****' : formatCurrency(sale.total)}</span>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setSelectedSale(sale); }}
                                            className="p-1.5 rounded-lg bg-white border border-gray-200 text-gray-400 hover:text-accent hover:border-accent transition-all opacity-0 group-hover/item:opacity-100"
                                            title="Ver detalhes"
                                        >
                                            <EyeIcon className="h-4 w-4" />
                                        </button>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center">
                                    <div className="flex flex-col gap-1.5">
                                        <p className="text-xs text-primary font-medium truncate max-w-[150px] flex items-center gap-1.5" title={customerMap[sale.customerId]}>
                                            <UserIcon className="h-3.5 w-3.5 text-gray-400" />
                                            {customerMap[sale.customerId] || sale.customerName || 'Cliente'}
                                        </p>
                                        <p className="text-xs text-muted flex items-center gap-1.5">
                                            <CubeIcon className="h-3.5 w-3.5 text-gray-400" />
                                            {isPrivacyMode ? '***' : sale.items.reduce((sum, i) => sum + i.quantity, 0)} {sale.items.length === 1 ? 'item' : 'itens'}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-1 justify-end">
                                        {getPaymentBadges(sale).map((badge, idx) => (
                                            <span key={idx} className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${badge.color}`}>
                                                {badge.method}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            {selectedSale && (
                <SaleDetailModal
                    sale={selectedSale}
                    productMap={productMap}
                    customers={customers}
                    users={users}
                    suppliers={suppliers}
                    onClose={() => setSelectedSale(null)}
                />
            )}
        </>
    );
});

const BillingTooltip: React.FC<any> = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        const formattedLabel = (() => {
            if (!label) return '';
            const lbl = label.toString();
            if (lbl.endsWith('h')) return `Hora: ${lbl}`;
            if (['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'].includes(lbl)) return `Mês: ${lbl}`;
            if (['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].includes(lbl)) return `Dia: ${lbl}`;
            if (/^\d{1,2}$/.test(lbl)) return `Dia: ${lbl}`;
            if (/^\d{4}$/.test(lbl)) return `Ano: ${lbl}`;
            return lbl;
        })();

        const rawData = payload[0]?.payload || {};
        const faturamento = rawData.faturamento || 0;
        const lucro = rawData.lucro || 0;
        const custo = rawData.custo !== undefined ? rawData.custo : Math.max(0, faturamento - lucro);
        const marginPct = faturamento > 0 ? ((lucro / faturamento) * 100).toFixed(1) : '0';

        return (
            <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-[0_4px_25px_rgba(0,0,0,0.12)] border border-gray-100 min-w-[220px]">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2 mb-3">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                        <ClockIcon className="w-3 h-3" /> {formattedLabel}
                    </p>
                    {faturamento > 0 && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
                            Margem: {marginPct}%
                        </span>
                    )}
                </div>
                <div className="space-y-2">
                    <div className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full bg-blue-600 shadow-sm"></div>
                            <span className="text-[11px] font-bold text-gray-600 uppercase">Faturamento Total</span>
                        </div>
                        <span className="text-xs font-black text-blue-600">
                            {formatCurrency(faturamento)}
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm"></div>
                            <span className="text-[11px] font-bold text-gray-600 uppercase">Lucro Líquido</span>
                        </div>
                        <span className="text-xs font-black text-emerald-600">
                            {formatCurrency(lucro)}
                        </span>
                    </div>
                    <div className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full bg-blue-300 shadow-sm"></div>
                            <span className="text-[11px] font-bold text-gray-400 uppercase">Custo Estimado</span>
                        </div>
                        <span className="text-xs font-bold text-gray-500">
                            {formatCurrency(custo)}
                        </span>
                    </div>
                </div>
            </div>
        );
    }
    return null;
};

const BillingChart: React.FC<{
    data: any[];
    period: string;
    onPeriodChange: (period: 'day' | 'week' | 'month' | 'year' | 'all_years') => void;
    className?: string;
    isPrivacyMode?: boolean;
    onNavigate?: () => void;
}> = React.memo(({ data, period, onPeriodChange, className, isPrivacyMode, onNavigate }) => {
    const [chartMode, setChartMode] = useState<'stacked' | 'sideBySide' | 'line'>('stacked');

    const chartData = useMemo(() => {
        return (data || []).map(item => {
            const faturamento = item.faturamento || 0;
            const lucro = item.lucro || 0;
            const custo = Math.max(0, faturamento - lucro);
            return {
                ...item,
                faturamento,
                lucro,
                custo
            };
        });
    }, [data]);

    return (
        <div className={`p-6 card-premium h-full flex flex-col ${className || ''}`}>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-xl shadow-sm">
                        <ChartBarIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-secondary uppercase tracking-wider">Faturamento x Lucro</h3>
                        <div className="flex items-center gap-4 mt-1.5 flex-wrap">
                            <div className="flex items-center gap-1.5 font-bold">
                                <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-2xs"></div>
                                <span className="text-[10px] text-gray-500 font-bold uppercase">
                                    {chartMode === 'stacked' ? 'Custo (Base da Barra)' : 'Faturamento'}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5 font-bold">
                                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-2xs"></div>
                                <span className="text-[10px] text-gray-500 font-bold uppercase">
                                    {chartMode === 'stacked' ? 'Lucro Líquido (Topo da Barra)' : 'Lucro'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center bg-gray-100 p-1 rounded-xl border border-gray-200 text-[10px] font-black uppercase">
                        <button
                            onClick={() => setChartMode('stacked')}
                            className={`px-2.5 py-1 rounded-lg transition-all ${chartMode === 'stacked' ? 'bg-white text-blue-600 shadow-xs font-black' : 'text-gray-500 hover:text-gray-800 font-bold'}`}
                            title="Exibe o lucro proporcionalmente dentro da barra de faturamento"
                        >
                            Empilhado
                        </button>
                        <button
                            onClick={() => setChartMode('sideBySide')}
                            className={`px-2.5 py-1 rounded-lg transition-all ${chartMode === 'sideBySide' ? 'bg-white text-blue-600 shadow-xs font-black' : 'text-gray-500 hover:text-gray-800 font-bold'}`}
                            title="Barras individuais de Faturamento e Lucro"
                        >
                            Lado a Lado
                        </button>
                        <button
                            onClick={() => setChartMode('line')}
                            className={`px-2.5 py-1 rounded-lg transition-all ${chartMode === 'line' ? 'bg-white text-blue-600 shadow-xs font-black' : 'text-gray-500 hover:text-gray-800 font-bold'}`}
                            title="Linha de Lucro com eixo duplo"
                        >
                            Linha
                        </button>
                    </div>

                    <select
                        value={period}
                        onChange={(e) => onPeriodChange(e.target.value as any)}
                        className="text-xs font-bold text-gray-500 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100 hover:bg-gray-100 focus:ring-2 focus:ring-blue-500/20 cursor-pointer outline-none transition-all"
                    >
                        <option value="day">Hoje</option>
                        <option value="week">Semana</option>
                        <option value="month">Mês</option>
                        <option value="year">Ano atual</option>
                        <option value="all_years">Anos</option>
                    </select>
                    {onNavigate && (
                        <button onClick={onNavigate} className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 transition-all active:scale-95" title="Ver relatórios">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                        </button>
                    )}
                </div>
            </div>

            <div className="flex-1 min-h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                    {chartMode === 'stacked' ? (
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
                            <defs>
                                <linearGradient id="costGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.85} />
                                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.6} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 10 }} />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                width={65}
                                tick={{ fill: 'var(--color-muted)', fontSize: 10 }}
                                tickFormatter={(value) => isPrivacyMode ? '****' : formatCurrency(value).replace(',00', '')}
                            />
                            <Tooltip
                                cursor={{ fill: '#9ca3af', opacity: 0.1, radius: 8 }}
                                content={isPrivacyMode ? () => null : <BillingTooltip />}
                            />
                            <Bar
                                dataKey="custo"
                                name="Custo / Operacional"
                                stackId="a"
                                fill="url(#costGradient)"
                                radius={[0, 0, 4, 4]}
                                maxBarSize={period === 'day' ? 12 : 36}
                            />
                            <Bar
                                dataKey="lucro"
                                name="Lucro Líquido"
                                stackId="a"
                                fill="#10b981"
                                radius={[6, 6, 0, 0]}
                                maxBarSize={period === 'day' ? 12 : 36}
                            />
                        </BarChart>
                    ) : chartMode === 'sideBySide' ? (
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 5 }} barGap={2} barCategoryGap="20%">
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 10 }} />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                width={65}
                                tick={{ fill: 'var(--color-muted)', fontSize: 10 }}
                                tickFormatter={(value) => isPrivacyMode ? '****' : formatCurrency(value).replace(',00', '')}
                            />
                            <Tooltip
                                cursor={{ fill: '#9ca3af', opacity: 0.1, radius: 8 }}
                                content={isPrivacyMode ? () => null : <BillingTooltip />}
                            />
                            <Bar dataKey="faturamento" name="Faturamento" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={period === 'day' ? 10 : 35} />
                            <Bar dataKey="lucro" name="Lucro" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={period === 'day' ? 10 : 35} />
                        </BarChart>
                    ) : (
                        <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
                            <defs>
                                <linearGradient id="billingGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.9} />
                                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.65} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-border)" />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 10 }} />
                            <YAxis
                                yAxisId="left"
                                axisLine={false}
                                tickLine={false}
                                width={65}
                                tick={{ fill: '#3b82f6', fontSize: 10, fontWeight: 700 }}
                                tickFormatter={(value) => isPrivacyMode ? '****' : formatCurrency(value).replace(',00', '')}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                axisLine={false}
                                tickLine={false}
                                width={65}
                                tick={{ fill: '#10b981', fontSize: 10, fontWeight: 700 }}
                                tickFormatter={(value) => isPrivacyMode ? '****' : formatCurrency(value).replace(',00', '')}
                            />
                            <Tooltip
                                cursor={{ fill: '#9ca3af', opacity: 0.1, radius: 8 }}
                                content={isPrivacyMode ? () => null : <BillingTooltip />}
                            />
                            <Bar
                                yAxisId="left"
                                dataKey="faturamento"
                                name="Faturamento"
                                fill="url(#billingGradient)"
                                radius={[6, 6, 0, 0]}
                                maxBarSize={period === 'day' ? 12 : 36}
                            />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="lucro"
                                name="Lucro"
                                stroke="#10b981"
                                strokeWidth={3}
                                dot={{ r: 4, fill: '#10b981', stroke: '#ffffff', strokeWidth: 2 }}
                                activeDot={{ r: 7, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                            />
                        </ComposedChart>
                    )}
                </ResponsiveContainer>
            </div>
        </div>
    );
});

const PaymentMethodTotalsCard: React.FC<{ sales: Sale[]; activeMethods: PaymentMethodParameter[]; creditInstallments: CreditInstallment[]; className?: string; isPrivacyMode?: boolean; onNavigate?: () => void }> = React.memo(({ sales, activeMethods, creditInstallments, className, isPrivacyMode, onNavigate }) => {
    const navigate = useNavigate();
    const [period, setPeriod] = useState<'day' | 'yesterday' | 'week' | 'month' | 'year'>('day');

    const normalizeName = (name: string) => {
        if (!name) return 'Outro';
        const n = name.trim();
        const lower = n.toLowerCase();
        if (lower === 'aparelho na troca') return 'Aparelho na Troca';
        if (lower === 'promissória' || lower === 'crediario' || lower === 'crediário') return 'Crediário';
        if (lower === 'débito' || lower === 'cartão débito' || lower === 'cartão de débito') return 'Débito';
        if (lower === 'crédito' || lower === 'cartão crédito' || lower === 'cartão de crédito') return 'Crédito';
        if (lower === 'dinheiro' || lower === 'espécie') return 'Dinheiro';
        return n;
    };

    const getColorForMethod = (method: string) => {
        const lower = method.toLowerCase();
        if (lower.includes('pix')) return { color: 'bg-emerald-500', barGradient: 'from-emerald-500 to-teal-400', lightColor: 'bg-emerald-50 text-emerald-700' };
        if (lower.includes('dinheiro') || lower.includes('espécie')) return { color: 'bg-amber-500', barGradient: 'from-amber-500 to-yellow-400', lightColor: 'bg-amber-50 text-amber-700' };
        if (lower.includes('débito')) return { color: 'bg-blue-500', barGradient: 'from-blue-500 to-cyan-400', lightColor: 'bg-blue-50 text-blue-700' };
        if (lower.includes('crédito')) return { color: 'bg-purple-500', barGradient: 'from-purple-500 to-indigo-500', lightColor: 'bg-purple-50 text-purple-700' };
        if (lower.includes('troca')) return { color: 'bg-orange-500', barGradient: 'from-orange-500 to-amber-500', lightColor: 'bg-orange-50 text-orange-700' };
        if (lower.includes('crediário') || lower.includes('crediario') || lower.includes('promissória')) return { color: 'bg-rose-500', barGradient: 'from-rose-500 to-red-500', lightColor: 'bg-rose-50 text-rose-700' };

        const colors = [
            { color: 'bg-pink-500', barGradient: 'from-pink-500 to-rose-400', lightColor: 'bg-pink-50 text-pink-700' },
            { color: 'bg-indigo-500', barGradient: 'from-indigo-500 to-purple-400', lightColor: 'bg-indigo-50 text-indigo-700' },
            { color: 'bg-teal-500', barGradient: 'from-teal-500 to-emerald-400', lightColor: 'bg-teal-50 text-teal-700' },
            { color: 'bg-cyan-500', barGradient: 'from-cyan-500 to-blue-400', lightColor: 'bg-cyan-50 text-cyan-700' },
        ];
        const hash = method.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
        return colors[Math.abs(hash) % colors.length];
    };

    const allMethodNames = useMemo(() => {
        const configured = activeMethods.map(m => normalizeName(m.name));
        const systemMethods = ['Aparelho na Troca'];
        const all = new Set([...configured, ...systemMethods]);
        return Array.from(all);
    }, [activeMethods]);

    const paymentData = useMemo(() => {
        const now = new Date();
        let startDate = new Date();
        let endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

        switch (period) {
            case 'day':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
                endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
                break;
            case 'yesterday':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
                endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
                break;
            case 'week':
                const dayOfWeek = now.getDay();
                startDate = new Date(now);
                startDate.setDate(now.getDate() - dayOfWeek);
                startDate.setHours(0, 0, 0, 0);
                endDate = new Date(startDate);
                endDate.setDate(startDate.getDate() + 6);
                endDate.setHours(23, 59, 59, 999);
                break;
            case 'month':
                startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
                endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
                break;
            case 'year':
                startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
                endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
                break;
        }

        const filteredSales = sales.filter(sale => {
            const saleDate = new Date(sale.date);
            return sale.status !== 'Cancelada' && saleDate >= startDate && saleDate <= endDate;
        });

        const totals: Record<string, number> = {};
        const open: Record<string, number> = {};
        allMethodNames.forEach(name => {
            totals[name] = 0;
            open[name] = 0;
        });

        let globalOpenCrediario = creditInstallments
            .filter(inst => inst.status !== 'paid' && inst.status !== 'Cancelada')
            .reduce((sum, inst) => sum + Math.max(0, inst.amount - inst.amountPaid), 0);
            
        open['Crediário'] = globalOpenCrediario;

        filteredSales.forEach(sale => {
            sale.payments.forEach(payment => {
                const methodKey = normalizeName(payment.method);
                if (totals[methodKey] === undefined) totals[methodKey] = 0;
                totals[methodKey] += payment.value;
            });
        });

        creditInstallments.forEach(inst => {
            if (inst.paidAt && inst.amountPaid > 0) {
                const paidDate = new Date(inst.paidAt);
                if (paidDate >= startDate && paidDate <= endDate) {
                    const methodKey = normalizeName(inst.paymentMethod || 'Dinheiro');
                    if (totals[methodKey] === undefined) totals[methodKey] = 0;
                    totals[methodKey] += inst.amountPaid;
                }
            }
        });

        return { totals, open };
    }, [sales, period, allMethodNames, creditInstallments]);

    const grandTotal = useMemo(() =>
        Object.values(paymentData.totals).reduce((sum: number, val: number) => sum + val, 0)
        , [paymentData.totals]);

    const activeMethodsCount = useMemo(() =>
        Object.values(paymentData.totals).filter((val: number) => val > 0).length
        , [paymentData.totals]);

    const renderedList = useMemo(() => {
        const keys = Object.keys(paymentData.totals);
        return keys.sort((a, b) => {
            const valA = paymentData.totals[a];
            const valB = paymentData.totals[b];
            if (valA !== valB) return valB - valA;
            return a.localeCompare(b);
        }).map(key => ({
            key,
            label: key,
            value: paymentData.totals[key],
            pendingValue: paymentData.open[key] || 0,
            ...getColorForMethod(key)
        }));
    }, [paymentData]);

    return (
        <div className={`p-6 card-premium flex flex-col h-full group transition-all duration-300 ${className || ''}`}>
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-orange-50 text-orange-600 rounded-xl shadow-sm">
                        <CreditCardIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider">Métodos de Pagamento</h3>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Resumo por período</p>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                    <select
                        value={period}
                        onChange={(e) => setPeriod(e.target.value as any)}
                        className="text-[10px] font-black tracking-widest text-gray-500 bg-gray-50 border border-gray-100 px-3 py-1.5 rounded-xl hover:bg-gray-100 outline-none transition-all uppercase cursor-pointer"
                    >
                        <option value="day">Hoje</option>
                        <option value="yesterday">Ontem</option>
                        <option value="week">Semana</option>
                        <option value="month">Mês</option>
                        <option value="year">Ano</option>
                    </select>
                    {onNavigate && (
                        <button onClick={onNavigate} className="p-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-600 transition-all active:scale-95" title="Ver vendas">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                        </button>
                    )}
                </div>
            </div>

            <div className="space-y-4 max-h-80 overflow-y-auto pr-2 custom-scrollbar flex-1">
                {renderedList.map(({ key, label, color, barGradient, value, pendingValue }) => {
                    const percentage = grandTotal > 0 ? (value / grandTotal) * 100 : 0;
                    const isZero = value === 0;

                    return (
                        <div key={key} className={`group/item transition-all ${isZero ? 'opacity-55 hover:opacity-100' : ''}`}>
                            <div className="flex justify-between items-center mb-1.5">
                                <div className="flex items-center gap-2 min-w-0">
                                    <div className={`w-2.5 h-2.5 rounded-full ${color} shrink-0`}></div>
                                    <span className="text-xs font-bold text-gray-800 truncate">{label}</span>
                                    {key === 'Crediário' && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                navigate('/financeiro?tab=crediarios');
                                            }}
                                            className={`text-[9px] font-black px-2 py-0.5 rounded-lg shrink-0 transition-all flex items-center gap-1 active:scale-95 group/btn ${
                                                pendingValue > 0
                                                    ? 'text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 shadow-2xs'
                                                    : 'text-emerald-600 bg-emerald-50 border border-emerald-100'
                                            }`}
                                            title="Clique para ir à gestão de crediários"
                                        >
                                            <span>Aberto: {isPrivacyMode ? '***' : formatCurrency(pendingValue)}</span>
                                            {pendingValue > 0 && (
                                                <svg className="w-2.5 h-2.5 opacity-70 group-hover/btn:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                                            )}
                                        </button>
                                    )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    {grandTotal > 0 && value > 0 && (
                                        <span className="text-[10px] font-black text-gray-400 bg-gray-100/80 px-1.5 py-0.5 rounded-md">
                                            {percentage.toFixed(1)}%
                                        </span>
                                    )}
                                    <span className={`text-xs font-black ${isZero ? 'text-gray-400' : 'text-gray-900'}`}>
                                        {isPrivacyMode ? 'R$ ****' : formatCurrency(value)}
                                    </span>
                                </div>
                            </div>
                            <div className="h-3 bg-gray-100/80 rounded-full overflow-hidden p-0.5 border border-gray-100/80">
                                <div
                                    className={`h-full rounded-full bg-gradient-to-r ${barGradient || 'from-indigo-500 to-purple-500'} transition-all duration-700 ease-out shadow-2xs`}
                                    style={{ width: `${percentage}%` }}
                                ></div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="mt-4 pt-3.5 border-t border-gray-100 flex justify-between items-center">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-gray-400 uppercase tracking-wider">Total Geral</span>
                    {activeMethodsCount > 0 && (
                        <span className="text-[9px] font-black text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">
                            {activeMethodsCount} método{activeMethodsCount > 1 ? 's' : ''}
                        </span>
                    )}
                </div>
                <span className="text-lg font-black text-emerald-600 tracking-tight">
                    {isPrivacyMode ? 'R$ ****' : formatCurrency(grandTotal)}
                </span>
            </div>
        </div>
    );
});

interface SoldItemInfo {
    productName: string;
    quantity: number;
    saleDate: string;
    saleId: string;
    productId: string;
}

const RecentSoldProductsCard: React.FC<{ soldItems: SoldItemInfo[]; className?: string; isPrivacyMode?: boolean }> = React.memo(({ soldItems, className, isPrivacyMode }) => {
    return (
        <div className={`p-6 card-premium flex flex-col h-full group hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-0.5 transition-all duration-300 ${className || ''}`}>
            <div className="flex items-center gap-4 mb-5">
                <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl border border-rose-100 shadow-2xs">
                    <TagIcon className="h-5 w-5" />
                </div>
                <div>
                    <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider">Últimas Vendas</h3>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Produtos vendidos recentemente</p>
                </div>
            </div>
            {soldItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center flex-1 py-8 text-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                    <TagIcon className="w-8 h-8 text-gray-300 mb-2" />
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Nenhum produto vendido recentemente</p>
                </div>
            ) : (
                <div className="space-y-2 flex-1 overflow-y-auto max-h-[320px] pr-1 custom-scrollbar">
                    {soldItems.map((item, index) => (
                        <div key={`${item.saleId}-${item.productId}-${index}`} className="p-3 bg-gray-50/60 hover:bg-white rounded-2xl border border-gray-100/80 hover:border-gray-200 hover:shadow-sm transition-all flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-black text-gray-800 truncate" title={item.productName}>
                                    {item.productName}
                                </p>
                                <div className="flex items-center gap-2 text-[10px] text-gray-400 font-bold mt-1">
                                    <span>{formatDateBR(item.saleDate, { day: '2-digit', month: '2-digit' })}</span>
                                    <span>•</span>
                                    <span>{formatTimeBR(item.saleDate)}</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[10px] font-black text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-lg shadow-2xs">
                                    {isPrivacyMode ? '***' : `x${item.quantity}`}
                                </span>
                                <span className="text-[10px] font-bold text-gray-500 bg-gray-200/70 border border-gray-200 px-2 py-0.5 rounded-lg">
                                    #{item.saleId.slice(-4).toUpperCase()}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
});

const RecentAddedProductsCard: React.FC<{ products: Product[]; suppliers: Supplier[]; className?: string; isPrivacyMode?: boolean }> = React.memo(({ products, suppliers, className, isPrivacyMode }) => {
    const getSupplierName = (id: string) => {
        const supplier = suppliers.find(s => s.id === id);
        return supplier ? supplier.name : 'COMPRA';
    };

    return (
        <div className={`p-6 card-premium flex flex-col h-full group hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-0.5 transition-all duration-300 ${className || ''}`}>
            <div className="flex items-center gap-4 mb-5">
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100 shadow-2xs">
                    <PlusIcon className="h-5 w-5" />
                </div>
                <div>
                    <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider">Estoque Recente</h3>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Últimos produtos adicionados</p>
                </div>
            </div>
            {products.length === 0 ? (
                <div className="flex flex-col items-center justify-center flex-1 py-8 text-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                    <PlusIcon className="w-8 h-8 text-gray-300 mb-2" />
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Nenhum produto recente</p>
                </div>
            ) : (
                <div className="space-y-2 flex-1 overflow-y-auto max-h-[320px] pr-1 custom-scrollbar">
                    {products.map((product) => (
                        <div key={product.id} className="p-3 bg-gray-50/60 hover:bg-white rounded-2xl border border-gray-100/80 hover:border-gray-200 hover:shadow-sm transition-all flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-black text-gray-800 truncate" title={product.model}>
                                    {product.model}
                                </p>
                                {product.variations && product.variations.length > 0 && (
                                    <p className="text-[10px] text-gray-500 font-medium truncate mt-0.5">
                                        {product.variations.map(v => v.valueName ? `${v.gradeName}: ${v.valueName}` : v.gradeName).join(', ')}
                                    </p>
                                )}
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                    {product.origin === 'Compra' ? (
                                        <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200/60">
                                            {getSupplierName(product.supplierId || '')}
                                        </span>
                                    ) : product.origin === 'Troca' ? (
                                        <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/60">TROCA</span>
                                    ) : (
                                        <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/60">CLIENTE</span>
                                    )}
                                    <span className="text-[10px] text-gray-400 font-bold">
                                        {new Date(product.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} • {new Date(product.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                            </div>
                            <span className="text-xs font-black text-gray-900 shrink-0">
                                {isPrivacyMode ? 'R$ ****' : formatCurrency(product.costPrice)}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
});

const RecentTradeInProductsCard: React.FC<{ products: any[]; className?: string; isPrivacyMode?: boolean }> = React.memo(({ products, className, isPrivacyMode }) => {
    return (
        <div className={`p-6 card-premium flex flex-col h-full group hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-0.5 transition-all duration-300 ${className || ''}`}>
            <div className="flex items-center gap-4 mb-5">
                <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl border border-rose-100 shadow-2xs">
                    <DeviceExchangeIcon className="h-5 w-5" />
                </div>
                <div>
                    <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider">Trocas Recentes</h3>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Aparelhos recebidos na troca</p>
                </div>
            </div>
            {products.length === 0 ? (
                <div className="flex flex-col items-center justify-center flex-1 py-8 text-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200">
                    <DeviceExchangeIcon className="w-8 h-8 text-gray-300 mb-2" />
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Nenhum aparelho Trade-in</p>
                </div>
            ) : (
                <div className="space-y-2 flex-1 overflow-y-auto max-h-[320px] pr-1 custom-scrollbar">
                    {products.map((product) => (
                        <div key={product.id} className="p-3 bg-gray-50/60 hover:bg-white rounded-2xl border border-gray-100/80 hover:border-gray-200 hover:shadow-sm transition-all flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-black text-gray-800 truncate" title={product.model}>
                                    {product.model}
                                </p>
                                {product.variations && product.variations.length > 0 && (
                                    <p className="text-[10px] text-gray-500 font-medium truncate mt-0.5">
                                        {product.variations.map((v: any) => v.valueName ? `${v.gradeName}: ${v.valueName}` : v.gradeName).join(', ')}
                                    </p>
                                )}
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/60">TROCA</span>
                                    <span className="text-[10px] text-gray-400 font-bold">
                                        {new Date(product.tradeInDate || product.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} • {new Date(product.tradeInDate || product.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                            </div>
                            <span className="text-xs font-black text-gray-900 shrink-0">
                                {isPrivacyMode ? 'R$ ****' : formatCurrency(product.costPrice)}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
});

const StockStatsCard: React.FC<{ products: Product[]; className?: string; isPrivacyMode?: boolean; onNavigate?: () => void }> = React.memo(({ products, className, isPrivacyMode, onNavigate }) => {
    const stats = useMemo(() => {
        const appleProducts = products.filter(p => p.stock > 0 && p.brand?.toLowerCase().includes('apple'));
        const otherProducts = products.filter(p => p.stock > 0 && !p.brand?.toLowerCase().includes('apple'));

        const calculateMetrics = (items: Product[]) => {
            const count = items.reduce((acc, p) => acc + (p.stock || 1), 0);
            const cost = items.reduce((acc, p) => acc + ((p.costPrice || 0) + (p.additionalCostPrice || 0)) * (p.stock || 1), 0);
            const value = items.reduce((acc, p) => acc + p.price * (p.stock || 1), 0);
            const markup = cost > 0 ? ((value - cost) / cost) * 100 : 0;
            return { count, cost, value, markup };
        };

        const apple = calculateMetrics(appleProducts);
        const others = calculateMetrics(otherProducts);
        const total = {
            count: apple.count + others.count,
            cost: apple.cost + others.cost,
            value: apple.value + others.value,
        };
        const totalMarkup = total.cost > 0 ? ((total.value - total.cost) / total.cost) * 100 : 0;

        return { apple, others, total: { ...total, markup: totalMarkup } };
    }, [products]);

    return (
        <div className={`p-6 card-premium flex flex-col h-full group hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer ${className || ''}`}
            onClick={() => onNavigate?.()}
        >
            <div className="flex justify-between items-center mb-5">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl border border-blue-100 shadow-2xs shrink-0">
                        <ArchiveBoxIcon className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-xs font-black text-gray-800 uppercase tracking-wider">Estoque</h3>
                        <p className="text-2xl font-black text-gray-900 tracking-tight leading-none mt-0.5">{isPrivacyMode ? '***' : stats.total.count}</p>
                    </div>
                </div>
                <span className="text-[10px] font-extrabold text-blue-600 bg-blue-50 px-3 py-1 rounded-full uppercase tracking-wide border border-blue-100 flex items-center gap-1.5 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                    Em Tempo Real
                </span>
            </div>

            <div className="grid grid-cols-2 gap-4 flex-1">
                {/* Apple Section */}
                <div className="flex flex-col p-4 bg-gray-50/80 rounded-2xl border border-gray-100 shadow-2xs relative overflow-hidden">
                    <div className="flex items-center justify-between mb-4 relative z-10">
                        <div className="flex items-center gap-2">
                            <div className="w-7 h-7 flex items-center justify-center bg-white rounded-xl border border-gray-200 shadow-2xs shrink-0 p-1.5">
                                <img src="/apple-logo.svg" alt="Apple" className="w-full h-full object-contain" />
                            </div>
                            <span className="font-black text-xs uppercase tracking-wider text-gray-700">Apple</span>
                        </div>
                        <span className="font-black text-lg text-gray-900">{isPrivacyMode ? '**' : stats.apple.count}</span>
                    </div>

                    <div className="space-y-2 mt-auto relative z-10">
                        <div className="flex justify-between items-center text-[11px] leading-tight text-gray-500 font-medium">
                            <span>Custo</span>
                            <span className="font-bold text-gray-800">{isPrivacyMode ? '***' : formatCurrency(stats.apple.cost)}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] leading-tight text-gray-500 font-medium">
                            <span>Venda</span>
                            <span className="font-black text-emerald-600">{isPrivacyMode ? '***' : formatCurrency(stats.apple.value)}</span>
                        </div>
                        <div className="pt-2 border-t border-gray-200/80 flex justify-between items-center">
                            <span className="text-[10px] font-black text-gray-400 uppercase">Markup</span>
                            <span className="text-xs font-black text-emerald-600">{isPrivacyMode ? '**' : `${stats.apple.markup.toFixed(1)}%`}</span>
                        </div>
                    </div>
                </div>

                {/* Others Section */}
                <div className="flex flex-col p-4 bg-gray-50/80 rounded-2xl border border-gray-100 shadow-2xs relative overflow-hidden">
                    <div className="flex items-center justify-between mb-4 relative z-10">
                        <div className="flex items-center gap-2">
                            <div className="w-7 h-7 flex items-center justify-center bg-white rounded-xl border border-gray-200 text-gray-500 shadow-2xs">
                                <CubeIcon className="w-4 h-4" />
                            </div>
                            <span className="font-black text-xs uppercase tracking-wider text-gray-700">Outros</span>
                        </div>
                        <span className="font-black text-lg text-blue-600">{isPrivacyMode ? '**' : stats.others.count}</span>
                    </div>

                    <div className="space-y-2 mt-auto relative z-10">
                        <div className="flex justify-between items-center text-[11px] leading-tight text-gray-500 font-medium">
                            <span>Custo</span>
                            <span className="font-bold text-gray-800">{isPrivacyMode ? '***' : formatCurrency(stats.others.cost)}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] leading-tight text-gray-500 font-medium">
                            <span>Venda</span>
                            <span className="font-black text-emerald-600">{isPrivacyMode ? '***' : formatCurrency(stats.others.value)}</span>
                        </div>
                        <div className="pt-2 border-t border-gray-200/80 flex justify-between items-center">
                            <span className="text-[10px] font-black text-gray-400 uppercase">Markup</span>
                            <span className="text-xs font-black text-emerald-600">{isPrivacyMode ? '**' : `${stats.others.markup.toFixed(1)}%`}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Total Footer */}
            <div className="mt-5 pt-4 border-t border-gray-100">
                <div className="flex items-end justify-between">
                    <div className="space-y-1">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                            <ChartBarIcon className="w-3.5 h-3.5 text-gray-400" /> Total Geral Estimado
                        </p>
                        <div className="flex flex-col gap-0.5">
                            <span className="text-xs text-gray-500 font-medium">Custo: <strong className="text-gray-800 font-black">{isPrivacyMode ? 'R$ ****' : formatCurrency(stats.total.cost)}</strong></span>
                            <span className="text-xs text-gray-500 font-medium">Markup Médio: <strong className="text-emerald-600 font-black">{isPrivacyMode ? '**' : `+${stats.total.markup.toFixed(2)}%`}</strong></span>
                        </div>
                    </div>
                    <div className="text-right">
                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Valor Total Venda</span>
                        <div className="text-2xl font-black text-emerald-600 tracking-tight leading-none">{isPrivacyMode ? 'R$ ****' : formatCurrency(stats.total.value)}</div>
                    </div>
                </div>
            </div>
        </div>
    );
});

const CustomersStatsCard: React.FC<{ customers: Customer[]; sales: Sale[]; className?: string; isPrivacyMode?: boolean; onNavigate?: () => void }> = React.memo(({ customers, sales, className, isPrivacyMode, onNavigate }) => {
    const navigate = useNavigate();
    const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'year' | 'all_years'>('month');

    // Calculate chart data and metrics
    const { chartData, newCustomersCount, totalDebt } = useMemo(() => {
        const now = new Date();
        let startDate = new Date();
        let endDate = new Date();

        // 1. Determine date range
        switch (period) {
            case 'day':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
                endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
                break;
            case 'week':
                const dayOfWeek = now.getDay();
                startDate.setDate(now.getDate() - dayOfWeek);
                startDate.setHours(0, 0, 0, 0);
                endDate.setDate(startDate.getDate() + 6);
                endDate.setHours(23, 59, 59, 999);
                break;
            case 'month':
                startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
                endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
                break;
            case 'year':
                startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
                endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
                break;
            case 'all_years':
                startDate = new Date(2000, 0, 1);
                endDate = new Date();
                break;
        }

        // 2. Filter new customers in period
        const newCustomers = customers.filter(c => {
            const dateStr = c.createdAt || c.created_at;
            if (!dateStr) return false;
            const date = new Date(dateStr);
            return date >= startDate && date <= endDate;
        });

        const newCustomersCount = newCustomers.length;

        // 3. Prepare Chart Data
        let chartData: { name: string; count: number }[] = [];

        if (period === 'year' || period === 'all_years') {
            const months = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
            const counts = new Array(12).fill(0);
            newCustomers.forEach(c => {
                const dateStr = c.createdAt || c.created_at;
                if (dateStr) {
                    const m = new Date(dateStr).getMonth();
                    counts[m]++;
                }
            });
            chartData = months.map((m, i) => ({ name: m, count: counts[i] }));
        } else {
            const map = new Map<number, number>();
            newCustomers.forEach(c => {
                const dateStr = c.createdAt || c.created_at;
                if (dateStr) {
                    const d = new Date(dateStr).getDate();
                    map.set(d, (map.get(d) || 0) + 1);
                }
            });

            if (period === 'day') {
                const byHour = new Array(24).fill(0);
                newCustomers.forEach(c => {
                    const dateStr = c.createdAt || c.created_at;
                    if (dateStr) byHour[new Date(dateStr).getHours()]++;
                });
                chartData = byHour.map((c, i) => ({ name: `${i}h`, count: c }));
            } else {
                const daysInMonth = endDate.getDate(); // Last day
                chartData = Array.from({ length: daysInMonth }, (_, i) => ({
                    name: `${i + 1}`,
                    count: map.get(i + 1) || 0
                }));
            }
        }

        // Usa credit_used do cadastro do cliente (sincronizado automaticamente após baixas de parcelas)
        const totalDebt = customers.reduce((acc, c) => acc + (c.credit_used || 0), 0);

        return { chartData, newCustomersCount, totalDebt };
    }, [customers, period]);


    return (
        <div className={`p-5 card-premium flex flex-col h-full justify-between transition-all duration-300 ${className || ''}`}>
            <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-50 text-purple-600 rounded-xl shadow-sm">
                        <UsersIcon className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-secondary uppercase tracking-wider">Clientes</h3>
                        <div className="flex items-center gap-2 mt-0.5">
                            <p className="text-2xl font-black text-gray-800 tracking-tight">{isPrivacyMode ? '***' : customers.length}</p>
                            {newCustomersCount > 0 && (
                                <span className="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full border border-green-200">
                                    +{isPrivacyMode ? '***' : newCustomersCount}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        value={period}
                        onChange={(e) => setPeriod(e.target.value as any)}
                        className="text-xs font-bold text-gray-500 bg-gray-50 px-3 py-1.5 rounded-xl border border-gray-100 hover:bg-gray-100 focus:ring-2 focus:ring-purple-500/20 cursor-pointer outline-none transition-all"
                    >
                        <option value="day">Hoje</option>
                        <option value="week">Semana</option>
                        <option value="month">Mês</option>
                        <option value="year">Ano</option>
                    </select>
                    {onNavigate && (
                        <button onClick={onNavigate} className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-600 transition-all active:scale-95" title="Ver clientes">
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
                        </button>
                    )}
                </div>
            </div>

            <div className="flex-1 flex flex-col justify-end">

                <div className="h-[75px] w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData}>
                            <defs>
                                <linearGradient id="colorCustomers" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                                    <stop offset="70%" stopColor="#10b981" stopOpacity={0.08} />
                                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <Area type="monotone" dataKey="count" stroke="#10b981" fillOpacity={1} fill="url(#colorCustomers)" strokeWidth={2.5} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border cursor-pointer group" onClick={() => navigate('/customers?filter=debtors')}>
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-red-50 to-rose-50/50 p-3 border border-red-100/50 shadow-sm transition-all duration-200 group-hover:shadow-md group-hover:bg-rose-50 group-active:scale-[0.99]">
                    <div className="relative flex justify-between items-center z-10">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-rose-600/80">
                            Valores a receber (Total)
                        </span>
                        <span className="text-base font-bold text-rose-700 tracking-tight">
                            {isPrivacyMode ? 'R$ ****' : formatCurrency(totalDebt)}
                        </span>
                    </div>
                    {/* Decorative element */}
                    <div className="absolute -right-2 -top-2 w-12 h-12 bg-red-100/50 rounded-full blur-lg" />
                </div>
            </div>
        </div>
    );
});

const DashboardSkeletonCard = () => (
    <div className="card-premium p-5 flex flex-col h-full animate-pulse">
        <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gray-100" />
            <div className="flex-1 space-y-2">
                <div className="h-3 bg-gray-100 rounded-full w-24" />
                <div className="h-6 bg-gray-100 rounded-full w-32" />
            </div>
        </div>
        <div className="flex-1 bg-gray-50 rounded-2xl" style={{ minHeight: '80px' }} />
        <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 gap-3">
            <div className="h-14 bg-gray-100 rounded-2xl" />
            <div className="h-14 bg-gray-100 rounded-2xl" />
        </div>
    </div>
);

const Dashboard: React.FC = () => {
    const { user, permissions } = useUser();
    const navigate = useNavigate();
    const canViewDashboard = permissions?.canAccessDashboard;
    const [loading, setLoading] = useState(true);
    const [salesLoading, setSalesLoading] = useState(true);
    const [ordersLoading, setOrdersLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [products, setProducts] = useState<Product[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [sales, setSales] = useState<Sale[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
    const [services, setServices] = useState<Service[]>([]);
    const [installments, setInstallments] = useState<CreditInstallment[]>([]);
    const [paymentMethods, setPaymentMethods] = useState<PaymentMethodParameter[]>([]);
    const [billingPeriod, setBillingPeriod] = useState<'day' | 'week' | 'month' | 'year' | 'all_years'>('year');
    const [isPrivacyMode, setIsPrivacyMode] = useState(() => {
        return localStorage.getItem('iStorePro_privacyMode') === 'true';
    });
    useEffect(() => {
        localStorage.setItem('iStorePro_privacyMode', isPrivacyMode.toString());
    }, [isPrivacyMode]);

    // Silencioso: sem toast ao negar acesso — comportamento premium SaaS
    const handlePermissionDenied = useCallback(() => {}, []);

    const handleNavigateVendas = useCallback(() => {
        if (getPermissionForRoute('/vendas', permissions)) { navigate('/vendas'); } else { handlePermissionDenied(); }
    }, [permissions, navigate, handlePermissionDenied]);

    const handleNavigateReports = useCallback(() => {
        if (getPermissionForRoute('/reports', permissions)) { navigate('/reports?tab=vendas'); } else { handlePermissionDenied(); }
    }, [permissions, navigate, handlePermissionDenied]);



    const isFetchingRef = useRef(false);
    const pendingReloadRef = useRef(false);

    const fetchData = useCallback(async (silent = false, retryCount = 0) => {
        if (isFetchingRef.current && retryCount === 0) return;
        isFetchingRef.current = true;
        if (!silent) setLoading(true);
        if (!silent) setSalesLoading(true);
        if (!silent) setOrdersLoading(true);
        if (!silent) setError(null);

        // Helper: Fetches data, logs errors, but returns fallback instead of throwing
        const fetchItem = async <T,>(name: string, fetcher: (uid?: string) => Promise<T>, fallback: T): Promise<T> => {
            try {
                return await fetcher(user?.id);
            } catch (error: any) {
                console.warn(`Dashboard: Falha ao carregar ${name}. Usando fallback.`, error);
                return fallback;
            }
        };

        try {
            // TIER 1: CRITICAL KPI DATA — todos os dados dos cards principais em paralelo
            // Puxa vendas desde o primeiro dia do ano atual para garantir que os gráficos anuais não percam dados
            // Se estivermos em janeiro, puxa 365 dias atrás para o dashboard ter histórico nos primeiros dias do ano.
            const now = new Date();
            let startDateStr = new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0];
            if (now.getMonth() === 0) { // Janeiro
                const oneYearAgo = new Date();
                oneYearAgo.setDate(oneYearAgo.getDate() - 365);
                startDateStr = oneYearAgo.toISOString().split('T')[0];
            }

            // OPTIMIZATION: We exclude heavy JSONB columns like 'stockHistory', 'priceHistory', 'checklist', 'observations'
            // for the dashboard view to save massive bandwidth and memory.
            const productSelect = 'id,sku,brand,category,model,price,costPrice,additionalCostPrice,stock,minimumStock,createdAt,origin,supplierId,serialNumber,imei1,imei2,color,storage,condition';

            // Fetch crítico paralelo: Sales + Products em paralelo, ServiceOrders + Services em paralelo separado
            const salesProductsPromise = Promise.all([
                fetchItem('Sales', () => getSales(undefined, undefined, startDateStr), []),
                fetchItem('Products', () => getProducts({ select: productSelect }), []),
            ]);

            const serviceOrderSelect = 'id,display_id,customer_name,device_model,created_at,updated_at,exit_date,status,total,subtotal,discount,items';
            const ordersServicesPromise = Promise.all([
                fetchItem('ServiceOrders', () => getServiceOrders(startDateStr, { select: serviceOrderSelect }), []),
                fetchItem('Services', () => getServices(), []),
            ]);

            // Resolve Sales+Products primeiro para liberar o loader principal
            const [salesData, productsData] = await salesProductsPromise;
            setSales(salesData);
            setProducts(productsData);
            if (!silent) setSalesLoading(false);

            // Once priority data is ready, clear global loader to show main KPIs
            if (!silent) setLoading(false);

            // Resolve ServiceOrders+Services (já em flight, só aguarda)
            ordersServicesPromise.then(([ordersData, servicesData]) => {
                setServiceOrders(ordersData);
                setServices(servicesData);
                setOrdersLoading(false);
            }).catch(() => setOrdersLoading(false));

            // TIER 2: BACKGROUND DATA (SECONDARY METRICS)
            fetchItem('Customers', () => getCustomers(false), []).then(setCustomers);
            fetchItem('Suppliers', () => getSuppliers(), []).then(setSuppliers);
            fetchItem('ActiveMethods', getPaymentMethods, []).then(setPaymentMethods);
            fetchItem('CreditInstallments', getCreditInstallments, []).then(setInstallments);
            fetchItem('Users', getUsers, []).then(setUsers);

        } catch (error: any) {
            console.error('Dashboard: Critical error fetching data:', error);
            if (retryCount < 2) {
                setTimeout(() => fetchData(silent, retryCount + 1), 2000);
                return;
            }
            if (!silent) setError(error.message || 'Falha ao carregar dados do dashboard.');
        } finally {
            isFetchingRef.current = false;
            if (!silent) setLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        if (canViewDashboard) {
            fetchData();
        }

        // Smart Reload Listener (cacheUtils já retransmite CLEAR_CACHE de outras abas via BroadcastChannel)
        let reloadTimer: ReturnType<typeof setTimeout> | null = null;
        const scheduleSilentReload = () => {
            if (!canViewDashboard) return;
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
                scheduleSilentReload();
            }
        };

        window.addEventListener('app-reloadData', scheduleSilentReload);
        document.addEventListener('visibilitychange', handleVisibility);

        return () => {
            if (reloadTimer) clearTimeout(reloadTimer);
            window.removeEventListener('app-reloadData', scheduleSilentReload);
            document.removeEventListener('visibilitychange', handleVisibility);
        };

    }, [fetchData, canViewDashboard]);

    const dashboardMetrics = React.useMemo(() => {
        const totalStock = products.reduce((acc, p) => acc + p.stock, 0);
        const stockCost = products.reduce((acc, p) => acc + ((p.costPrice || 0) + (p.additionalCostPrice || 0)) * p.stock, 0);
        const stockValue = products.reduce((acc, p) => acc + p.price * p.stock, 0);
        const markup = stockCost > 0 ? ((stockValue - stockCost) / stockCost) * 100 : 0;
        const customerCount = customers.length;
        const tradeInProductIds = new Set(
            sales.filter(s => s.status !== 'Cancelada')
                .flatMap(s => (s.payments || []))
                .filter(p => (p.method === 'Aparelho na Troca' || p.tradeInDetails) && p.tradeInDetails?.productId)
                .map(p => String(p.tradeInDetails.productId))
        );
        const tradeInCount = products.filter(p => (p.origin === 'Troca' || p.origin === 'Comprado de Cliente' || tradeInProductIds.has(String(p.id))) && p.stock > 0).reduce((acc, p) => acc + p.stock, 0);

        const now = new Date();
        let billingChartData: { name: string; faturamento: number; lucro: number }[] = [];
        const relevantSales = sales.filter(s => s.status !== 'Cancelada');

        const productMapData = products.reduce((acc, p) => {
            acc[p.id] = p;
            return acc;
        }, {} as Record<string, Product>);

        const calculateProfit = (sale: Sale) => {
            const cost = (sale.items || []).reduce((sum, item) => {
                const snapshotCost = (item.costPrice !== undefined) ? ((item.costPrice || 0) + ((item as any).additionalCostPrice || 0)) : undefined;
                const p = productMapData[item.productId];
                const fallbackCost = ((p?.costPrice || 0) + (p?.additionalCostPrice || 0));
                return sum + (snapshotCost !== undefined ? snapshotCost : fallbackCost) * item.quantity;
            }, 0);
            return sale.total - cost;
        };

        if (billingPeriod === 'year') {
            const dataMap = relevantSales
                .filter(sale => new Date(sale.date).getFullYear() === now.getFullYear())
                .reduce((acc, sale) => {
                    const m = new Date(sale.date).getMonth();
                    acc[m] = acc[m] || { billing: 0, profit: 0 };
                    acc[m].billing += sale.total;
                    acc[m].profit += calculateProfit(sale);
                    return acc;
                }, {} as Record<number, { billing: number; profit: number }>);

            const monthNames = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
            billingChartData = monthNames.map((name, i) => ({ name, faturamento: dataMap[i]?.billing || 0, lucro: dataMap[i]?.profit || 0 }));
        } else if (billingPeriod === 'month') {
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
            const daysInMonth = endOfMonth.getDate();
            const dataMap = relevantSales
                .filter(s => { const d = new Date(s.date); return d >= startOfMonth && d <= endOfMonth; })
                .reduce((acc, sale) => {
                    const day = new Date(sale.date).getDate();
                    acc[day] = acc[day] || { billing: 0, profit: 0 };
                    acc[day].billing += sale.total;
                    acc[day].profit += calculateProfit(sale);
                    return acc;
                }, {} as Record<number, { billing: number; profit: number }>);
            billingChartData = Array.from({ length: daysInMonth }, (_, i) => ({
                name: (i + 1).toString().padStart(2, '0'),
                faturamento: dataMap[i + 1]?.billing || 0,
                lucro: dataMap[i + 1]?.profit || 0
            }));
        } else if (billingPeriod === 'week') {
            const dayOfWeek = now.getDay();
            const startOfWeek = new Date(now);
            startOfWeek.setDate(now.getDate() - dayOfWeek);
            startOfWeek.setHours(0, 0, 0, 0);
            const endOfWeek = new Date(startOfWeek);
            endOfWeek.setDate(startOfWeek.getDate() + 6);
            endOfWeek.setHours(23, 59, 59, 999);
            const dataMap = relevantSales
                .filter(s => { const d = new Date(s.date); return d >= startOfWeek && d <= endOfWeek; })
                .reduce((acc, sale) => {
                    const day = new Date(sale.date).getDay();
                    acc[day] = acc[day] || { billing: 0, profit: 0 };
                    acc[day].billing += sale.total;
                    acc[day].profit += calculateProfit(sale);
                    return acc;
                }, {} as Record<number, { billing: number; profit: number }>);
            const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
            billingChartData = weekDays.map((name, i) => ({ name, faturamento: dataMap[i]?.billing || 0, lucro: dataMap[i]?.profit || 0 }));
        } else if (billingPeriod === 'day') {
            const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const dataMap = relevantSales
                .filter(s => new Date(s.date) >= startOfDay)
                .reduce((acc, sale) => {
                    const hour = new Date(sale.date).getHours();
                    acc[hour] = acc[hour] || { billing: 0, profit: 0 };
                    acc[hour].billing += sale.total;
                    acc[hour].profit += calculateProfit(sale);
                    return acc;
                }, {} as Record<number, { billing: number; profit: number }>);
            billingChartData = Array.from({ length: 24 }, (_, i) => ({
                name: `${i.toString().padStart(2, '0')}h`,
                faturamento: dataMap[i]?.billing || 0,
                lucro: dataMap[i]?.profit || 0
            }));
        } else if (billingPeriod === 'all_years') {
            const dataMap = relevantSales.reduce((acc, sale) => {
                const year = new Date(sale.date).getFullYear();
                acc[year] = acc[year] || { billing: 0, profit: 0 };
                acc[year].billing += sale.total;
                acc[year].profit += calculateProfit(sale);
                return acc;
            }, {} as Record<number, { billing: number; profit: number }>);
            const years = Array.from(new Set(relevantSales.map(s => new Date(s.date).getFullYear()))).sort((a: number, b: number) => a - b);
            if (years.length === 0) years.push(now.getFullYear());
            billingChartData = years.map(year => ({ name: year.toString(), faturamento: dataMap[year]?.billing || 0, lucro: dataMap[year]?.profit || 0 }));
        }

        const totalFaturamento = relevantSales.reduce((acc, s) => acc + s.total, 0);
        const totalLucro = relevantSales.reduce((acc, s) => acc + calculateProfit(s), 0);

        return { totalStock, stockCost, stockValue, markup, customerCount, tradeInCount, totalFaturamento, totalLucro, billingChartData };
    }, [products, customers, sales, billingPeriod]);

    const { recentSales, recentSoldItems, recentAddedProducts, recentTradeInProducts } = React.useMemo(() => {
        // Filter out Cancelled and Pending sales to show only finalized/effective sales in "Recent Sold Products"
        const sortedSales = [...sales]
            .filter(s => s.status !== 'Cancelada' && s.status !== 'Pendente')
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        const recentSales = sortedSales.slice(0, 5);

        const productMap = products.reduce((acc, p) => {
            acc[p.id] = p.model;
            return acc;
        }, {} as Record<string, string>);

        const recentSoldItems: SoldItemInfo[] = sortedSales
            .flatMap(sale => sale.items.map(item => ({
                productName: productMap[item.productId] || item.productName || item.model || 'Desconhecido',
                quantity: item.quantity,
                saleDate: sale.date,
                saleId: sale.id,
                productId: item.productId,
            })))
            .slice(0, 5);

        const sortedProducts = [...products].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        const recentAddedProducts = sortedProducts.slice(0, 5);

        // Trade-ins from finalized sales:
        const tradeInsFromSales = sortedSales.flatMap(sale => {
            const tradePayments = (sale.payments || []).filter((p: any) => p.method === 'Aparelho na Troca' || p.tradeInDetails);
            return tradePayments.map((p: any) => {
                const prod = p.tradeInDetails?.productId ? products.find(prodItem => prodItem.id === p.tradeInDetails.productId) : null;
                return {
                    id: p.tradeInDetails?.productId || p.id || `${sale.id}-trade`,
                    model: p.tradeInDetails?.model || prod?.model || 'Aparelho de Troca',
                    variations: prod?.variations,
                    costPrice: p.value != null ? Number(p.value) : (prod?.costPrice || 0),
                    createdAt: sale.date,
                    tradeInDate: sale.date,
                    origin: 'Troca',
                    stock: prod?.stock ?? 0,
                };
            });
        });

        const saleTradeInProductIds = new Set(tradeInsFromSales.map(t => String(t.id)));
        const directTradeInProducts = products
            .filter(p => (p.origin === 'Troca' || p.origin === 'Comprado de Cliente') && !saleTradeInProductIds.has(String(p.id)))
            .map(p => ({
                ...p,
                tradeInDate: p.createdAt
            }));

        const recentTradeInProducts = [...tradeInsFromSales, ...directTradeInProducts]
            .sort((a, b) => new Date((b as any).tradeInDate || b.createdAt).getTime() - new Date((a as any).tradeInDate || a.createdAt).getTime())
            .slice(0, 10);

        return { recentSales, recentSoldItems, recentAddedProducts, recentTradeInProducts };
    }, [sales, products]);

    const lowStockCount = useMemo(() => {
        const groupedMap = new Map<string, Product>();
        const finalResults: Product[] = [];

        products.forEach(p => {
            const isUnique = !!((p.serialNumber || '').trim() || (p.imei1 || '').trim() || (p.imei2 || '').trim());
            const hasVariations = p.variations && p.variations.length > 0;

            if (isUnique || hasVariations) {
                finalResults.push(p);
            } else {
                const key = `${p.model}|${p.brand}|${p.color}|${p.storage}|${p.condition}|${p.warranty}|${p.price}-${p.costPrice || 0}-${p.wholesalePrice || 0}|${p.supplierId}|${p.storageLocation}`;
                const existing = groupedMap.get(key);
                if (!existing) groupedMap.set(key, { ...p });
                else existing.stock += p.stock;
            }
        });

        const combinedList = [...finalResults, ...Array.from(groupedMap.values())];

        return combinedList.filter(p => {
            const isUnique = !!((p.serialNumber || '').trim() || (p.imei1 || '').trim() || (p.imei2 || '').trim());
            return !isUnique && p.stock > 0 && p.minimumStock !== undefined && p.stock <= p.minimumStock;
        }).length;
    }, [products]);

    const financialDiscrepancyCount = React.useMemo(() => {
        return sales.filter(s => s.status === 'Finalizada').filter(s => {
            const totalPaid = s.payments.reduce((acc, p) => acc + p.value, 0);
            return s.total > totalPaid + 0.01;
        }).length;
    }, [sales]);

    const peakSalesInfo = React.useMemo(() => {
        if (!sales || sales.length === 0) return null;
        const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
        const hourRanges = [
            { label: '08h-10h', min: 8, max: 10 },
            { label: '10h-12h', min: 10, max: 12 },
            { label: '12h-14h', min: 12, max: 14 },
            { label: '14h-16h', min: 14, max: 16 },
            { label: '16h-18h', min: 16, max: 18 },
            { label: '18h-20h+', min: 18, max: 24 },
        ];

        const matrix: { sales: number; revenue: number }[][] = Array.from({ length: 7 }, () =>
            Array.from({ length: hourRanges.length }, () => ({ sales: 0, revenue: 0 }))
        );

        let maxRevenueInSlot = 0;
        let peakSlot = { dayIndex: 0, hourIndex: 0, revenue: 0, sales: 0 };

        sales.forEach(s => {
            if (s.status === 'Cancelada') return;
            const date = new Date(s.date);
            const dayIndex = date.getDay();
            const hour = date.getHours();

            const hourIndex = hourRanges.findIndex(r => hour >= r.min && hour < r.max);
            if (hourIndex !== -1 && dayIndex >= 0 && dayIndex < 7) {
                matrix[dayIndex][hourIndex].sales += 1;
                matrix[dayIndex][hourIndex].revenue += s.total;

                if (matrix[dayIndex][hourIndex].revenue > maxRevenueInSlot) {
                    maxRevenueInSlot = matrix[dayIndex][hourIndex].revenue;
                    peakSlot = {
                        dayIndex,
                        hourIndex,
                        revenue: matrix[dayIndex][hourIndex].revenue,
                        sales: matrix[dayIndex][hourIndex].sales
                    };
                }
            }
        });

        if (maxRevenueInSlot === 0) return null;

        return {
            day: days[peakSlot.dayIndex],
            hourRange: hourRanges[peakSlot.hourIndex].label,
            revenue: peakSlot.revenue,
            salesCount: peakSlot.sales
        };
    }, [sales]);


    if (loading) return <SuspenseFallback fullScreen />;
    if (error) return (
        <div className="flex flex-col items-center justify-center h-full gap-4 py-10">
            <p className="text-center text-danger">{error}</p>
            <button
                onClick={() => fetchData()}
                className="px-4 py-2 bg-primary text-white rounded-lg font-semibold hover:bg-primary/90 transition-colors"
            >
                Tentar Novamente
            </button>
        </div>
    );


    return (
        <div className="space-y-6">

            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-3">
                        <h1 className="text-3xl font-bold text-primary">Dashboard</h1>
                        <div className="relative group">
                            <button
                                onClick={() => setIsPrivacyMode(!isPrivacyMode)}
                                className={`p-2.5 rounded-xl transition-all duration-300 shadow-sm border ${isPrivacyMode ? 'bg-[#7B61FF]/10 border-[#7B61FF]/30 text-[#7B61FF]' : 'bg-white border-gray-100 text-[#7B61FF]/40 hover:text-[#7B61FF] hover:border-[#7B61FF]/20 hover:bg-[#7B61FF]/5'}`}
                            >
                                {isPrivacyMode ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                            </button>
                            {/* Modern Tooltip/Legend */}
                            <div className="absolute left-0 bottom-full mb-3 hidden group-hover:block transition-all duration-300 z-[100]">
                                <div className="bg-gray-900 text-white text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-xl shadow-2xl whitespace-nowrap animate-slide-up relative underline-offset-4 decoration-[#7B61FF]">
                                    {isPrivacyMode ? 'Mostrar valores sensíveis' : 'Ocultar valores e estoque'}
                                    {/* Tooltip Arrow */}
                                    <div className="absolute top-full left-4 border-8 border-transparent border-t-gray-900"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                    {lowStockCount > 0 && <LowStockBanner count={lowStockCount} isPrivacyMode={isPrivacyMode} />}
                    {financialDiscrepancyCount > 0 && <FinancialDiscrepancyBanner count={financialDiscrepancyCount} isPrivacyMode={isPrivacyMode} />}
                    <PeakSalesBanner peakInfo={peakSalesInfo} />
                </div>
            </div>

            <div className="grid gap-4 sm:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-4 auto-rows-fr">
                {salesLoading ? <DashboardSkeletonCard /> : (
                    <ProfitCard sales={sales} products={products} isPrivacyMode={isPrivacyMode} to="/vendas" permissions={permissions} onDenied={handlePermissionDenied} />
                )}
                {ordersLoading ? <DashboardSkeletonCard /> : (
                    <ServiceOrderProfitCard
                        serviceOrders={serviceOrders}
                        services={services}
                        products={products}
                        isPrivacyMode={isPrivacyMode}
                        to="/service-orders/financial"
                    />
                )}
                <ProtectedLink to="/products" className="block h-full md:col-span-2" permissions={permissions} onDenied={handlePermissionDenied}>
                    <StockStatsCard products={products} isPrivacyMode={isPrivacyMode} />
                </ProtectedLink>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr">
                <div className="md:col-span-1 h-full">
                    <CustomersStatsCard
                        customers={customers}
                        sales={sales}
                        isPrivacyMode={isPrivacyMode}
                        onNavigate={() => {
                            if (getPermissionForRoute('/customers', permissions)) { navigate('/customers'); } else { handlePermissionDenied(); }
                        }}
                    />
                </div>
                <OpenServiceOrdersCard serviceOrders={serviceOrders} isPrivacyMode={isPrivacyMode} to="/service-orders/list" />
                <ProtectedLink to="/products?filter=low_stock" className="block h-full" permissions={permissions} onDenied={handlePermissionDenied}>
                    <LowStockBulkProductsCard products={products} isPrivacyMode={isPrivacyMode} to="/products?filter=low_stock" />
                </ProtectedLink>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1">
                    <SalesByDayCard
                        sales={sales}
                        customers={customers}
                        products={products}
                        users={users}
                        suppliers={suppliers}
                        isPrivacyMode={isPrivacyMode}
                        to="/vendas?period=hoje"
                        permissions={permissions}
                        onDenied={handlePermissionDenied}
                    />
                </div>
                <div className="lg:col-span-2 min-h-[400px]">
                    <BillingChart data={dashboardMetrics.billingChartData} period={billingPeriod} onPeriodChange={setBillingPeriod} isPrivacyMode={isPrivacyMode} onNavigate={handleNavigateReports} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 auto-rows-fr">
                <ProtectedLink to="/products" className="block h-full" permissions={permissions} onDenied={handlePermissionDenied}><RecentAddedProductsCard products={recentAddedProducts} suppliers={suppliers} isPrivacyMode={isPrivacyMode} /></ProtectedLink>
                <ProtectedLink to="/products?type=troca" className="block h-full" permissions={permissions} onDenied={handlePermissionDenied}><RecentTradeInProductsCard products={recentTradeInProducts} isPrivacyMode={isPrivacyMode} /></ProtectedLink>
                <PaymentMethodTotalsCard sales={sales} activeMethods={paymentMethods} creditInstallments={installments} isPrivacyMode={isPrivacyMode} onNavigate={handleNavigateVendas} />
                <ProtectedLink to="/vendas" className="block h-full" permissions={permissions} onDenied={handlePermissionDenied}><RecentSoldProductsCard soldItems={recentSoldItems} isPrivacyMode={isPrivacyMode} /></ProtectedLink>
            </div>

        </div>
    );
};

export default Dashboard;
