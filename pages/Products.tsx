
import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { Product, Sale, Customer, User, ProductCondition, PurchaseOrder, Supplier, StockStatus, Brand, Category, ProductModel, Grade, GradeValue, FinancialStatus, PermissionSet, StorageLocationParameter } from '../types.ts';
import {
    getProducts, addProduct, updateProduct, deleteProduct, getProductSalesHistory,
    getCustomers, getUsers, updateProductStock, updateMultipleProducts,
    getPurchaseOrders, getSuppliers, deletePurchaseOrder, updatePurchaseFinancialStatus, addSupplier,
    cancelPurchaseOrder,
    getBrands, getCategories, getProductModels, getGrades, getGradeValues, revertPurchaseLaunch,
    formatCurrency, 
    getSales, getStorageLocations, getProductsByPurchaseForLabels,
    searchProductsRPC
} from '../services/mockApi.ts';
import { useToast } from '../contexts/ToastContext.tsx';
import { useUser } from '../contexts/UserContext.tsx';
import { supabase } from '../supabaseClient.ts';
import CustomDatePicker from '../components/CustomDatePicker.tsx';
import ConfirmationModal from '../components/ConfirmationModal.tsx';
import UpdateStockModal from '../components/UpdateStockModal.tsx';
import ProductHistoryModal from '../components/ProductHistoryModal.tsx';
import BulkPriceUpdateModal from '../components/BulkPriceUpdateModal.tsx';
import BulkLocationUpdateModal from '../components/BulkLocationUpdateModal.tsx';
import PurchaseOrderDetailModal from '../components/PurchaseOrderDetailModal.tsx';
import DeleteWithReasonModal from '../components/DeleteWithReasonModal.tsx';
import { toDateValue, formatDateBR } from '../utils/dateUtils.ts';
import {
    SpinnerIcon, EditIcon, TrashIcon, SearchIcon, PlusIcon, TagIcon, EllipsisVerticalIcon, Cog6ToothIcon,
    TicketIcon, DocumentArrowUpIcon, ArchiveBoxIcon, XCircleIcon, EyeIcon,
    BanknotesIcon, DocumentTextIcon, ArrowsUpDownIcon, ShoppingCartIcon, ChevronLeftIcon, ChevronRightIcon,
    ArrowUturnLeftIcon, AdjustmentsHorizontalIcon, CurrencyDollarIcon, MapPinIcon, ChevronDownIcon, ClockIcon, PrinterIcon, SuccessIcon
} from '../components/icons.tsx';

import { lazyWithRetry, lazyWithRetryNamed } from '../utils/lazyWithRetry.ts';

// Lazy load heavy modal components for better performance (with auto-retry on chunk fail)
const ProductModal = lazyWithRetry(() => import('../components/ProductModal.tsx'), 'ProductModal');
const PurchaseOrderModal = lazyWithRetryNamed(() => import('../components/PurchaseOrderModal.tsx'), 'PurchaseOrderModal', 'PurchaseOrderModal');
const StockInModal = lazyWithRetry(() => import('../components/StockInModal.tsx'), 'StockInModal');
const PriceListModal = lazyWithRetry(() => import('../components/PriceListModal.tsx'), 'PriceListModal');
const StockComparisonModal = lazyWithRetry(() => import('../components/StockComparisonModal.tsx'), 'StockComparisonModal');
const LabelGeneratorModal = lazyWithRetry(() => import('../components/LabelGenerator/LabelGeneratorModal.tsx'), 'LabelGeneratorModal');
const StockMovementModal = lazyWithRetry(() => import('../components/StockMovementModal.tsx'), 'StockMovementModal');


const ProductActionsDropdown: React.FC<{ onHistory: () => void, onUpdateStock: () => void, onEdit: () => void, onDelete: () => void, permissions: PermissionSet | null }> = ({ onHistory, onUpdateStock, onEdit, onDelete, permissions }) => {
    const [isOpen, setIsOpen] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [style, setStyle] = useState<React.CSSProperties>({});

    const handleToggle = () => {
        if (isOpen) {
            setIsOpen(false);
        } else {
            if (!buttonRef.current) return;
            const rect = buttonRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const menuHeight = 200;

            const newStyle: React.CSSProperties = {
                position: 'fixed',
                width: '11rem',
                right: window.innerWidth - rect.right,
                zIndex: 9999,
            };

            if (spaceBelow < menuHeight && rect.top > menuHeight) {
                newStyle.bottom = window.innerHeight - rect.top;
            } else {
                newStyle.top = rect.bottom;
            }

            setStyle(newStyle);
            setIsOpen(true);
        }
    };

    useEffect(() => {
        const handleOutsideClick = (event: MouseEvent) => {
            if (isOpen && dropdownRef.current && !dropdownRef.current.contains(event.target as Node) && buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        const handleScroll = () => { if (isOpen) setIsOpen(false); };
        document.addEventListener('mousedown', handleOutsideClick);
        window.addEventListener('scroll', handleScroll, true);
        window.addEventListener('resize', handleScroll);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            window.removeEventListener('scroll', handleScroll, true);
            window.removeEventListener('resize', handleScroll);
        };
    }, [isOpen]);

    const menuItemClasses = "w-full text-left flex items-center gap-3 px-4 py-2 text-sm";

    return (
        <div>
            <button ref={buttonRef} onClick={handleToggle} className="p-1 rounded-full hover:bg-gray-200 text-muted"><EllipsisVerticalIcon className="h-5 w-5" /></button>
            {isOpen && createPortal(
                <div ref={dropdownRef} style={style} className="rounded-xl shadow-lg bg-surface ring-1 ring-black ring-opacity-5">
                    <div className="py-1">
                        <button onClick={() => { onHistory(); setIsOpen(false); }} className={`${menuItemClasses} text-secondary hover:bg-surface-secondary`}>
                            <DocumentTextIcon className="h-4 w-4" /> Histórico
                        </button>
                        {permissions?.canEditStock && (
                            <button onClick={() => { onUpdateStock(); setIsOpen(false); }} className={`${menuItemClasses} text-secondary hover:bg-surface-secondary`}>
                                <AdjustmentsHorizontalIcon className="h-4 w-4" /> Editar Estoque
                            </button>
                        )}
                        {permissions?.canEditProduct && (
                            <button onClick={() => { onEdit(); setIsOpen(false); }} className={`${menuItemClasses} text-secondary hover:bg-surface-secondary`}>
                                <EditIcon className="h-4 w-4" /> Editar
                            </button>
                        )}
                        {permissions?.canDeleteProduct && (
                            <button onClick={() => { onDelete(); setIsOpen(false); }} className={`${menuItemClasses} text-danger hover:bg-danger-light`}>
                                <TrashIcon className="h-4 w-4" /> Excluir
                            </button>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

const StatusTag: React.FC<{ text: string; type: 'success' | 'warning' | 'danger' | 'info' | 'default' | 'warning-filled' }> = ({ text, type }) => {
    const colors = {
        success: 'bg-green-100 text-green-700',
        warning: 'bg-orange-100 text-orange-700',
        'warning-filled': 'bg-orange-500 text-white',
        danger: 'bg-red-100 text-red-700',
        info: 'bg-blue-100 text-blue-700',
        default: 'bg-gray-100 text-gray-700'
    };
    return <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${colors[type]}`}>{text}</span>;
};

// --- Loading States ---
const SkeletonRow: React.FC<{ columns: number }> = ({ columns }) => (
    <tr className="animate-pulse border-b border-border">
        {Array.from({ length: columns }).map((_, i) => (
            <td key={i} className="px-4 py-3">
                <div className="h-4 bg-gray-200 rounded w-full"></div>
            </td>
        ))}
    </tr>
);


// --- Supplier Label Logic ---
const getSupplierColorClass = (supplier: Supplier | undefined) => {
    if (!supplier) return 'bg-gray-100 text-gray-700';
    if (supplier.linkedCustomerId) return 'bg-purple-100 text-purple-700 border border-purple-200'; // Client-Suppliers (Purple) - Mantendo roxo para diferenciar "Cliente"

    // All standard suppliers should be Orange as requested
    return 'bg-orange-100 text-orange-700 border border-orange-200';
};


const getInitialMonthStart = () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    return toDateValue(firstDay);
};

const getInitialMonthEnd = () => {
    const today = new Date();
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return toDateValue(lastDay);
};

const Products: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'estoque' | 'compras'>('estoque');
    const [loading, setLoading] = useState(true);
    const { showToast } = useToast();
    const { permissions, user, loading: authLoading } = useUser();
    const location = useLocation();

    // Deep linking from Dashboard
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const tab = params.get('tab');
        const type = params.get('type');
        const filterStatus = params.get('status');

        if (tab === 'compras') {
            setActiveTab('compras');
        } else if (tab === 'estoque') {
            setActiveTab('estoque');
        }

        if (type === 'troca') {
            setFilters(prev => ({ ...prev, type: 'Produtos de troca', stock: 'Todos' }));
        }

        if (filterStatus === 'baixo_estoque' || params.get('filter') === 'low_stock') {
            setFilters(prev => ({ ...prev, stock: 'Em estoque', type: 'Estoque baixo' }));
        }
    }, [location]);


    const [products, setProducts] = useState<Product[]>([]);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [brands, setBrands] = useState<Brand[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [productModels, setProductModels] = useState<ProductModel[]>([]);
    const [grades, setGrades] = useState<Grade[]>([]);
    const [gradeValues, setGradeValues] = useState<GradeValue[]>([]);
    const [sales, setSales] = useState<Sale[]>([]);
    const [storageLocations, setStorageLocations] = useState<StorageLocationParameter[]>([]);

    const [searchTerm, setSearchTerm] = useState('');
    const [isPriceListModalOpen, setIsPriceListModalOpen] = useState(false);
    const [isStockComparisonModalOpen, setIsStockComparisonModalOpen] = useState(false);
    const [isProductModalOpen, setIsProductModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [isBulkUpdateModalOpen, setIsBulkUpdateModalOpen] = useState(false);
    const [isBulkLocationUpdateModalOpen, setIsBulkLocationUpdateModalOpen] = useState(false);
    const [isUpdateStockModalOpen, setIsUpdateStockModalOpen] = useState(false);
    const [isLabelGeneratorModalOpen, setIsLabelGeneratorModalOpen] = useState(false);
    const [labelGeneratorPreSelected, setLabelGeneratorPreSelected] = useState<Product[]>([]);
    const [isStockMovementModalOpen, setIsStockMovementModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
    const [productToDelete, setProductToDelete] = useState<Product | null>(null);
    const [productForHistory, setProductForHistory] = useState<Product | null>(null);
    const [productForStockUpdate, setProductForStockUpdate] = useState<Product | null>(null);
    const [productSalesHistory, setProductSalesHistory] = useState<Sale[]>([]);
    const [filters, setFilters] = useState({ stock: 'Em estoque', condition: 'Todos', location: 'Todos', type: 'Todos' });
    const [inventorySortOrder, setInventorySortOrder] = useState<'newest' | 'oldest'>('newest');
    const [itemsPerPage, setItemsPerPage] = useState<15 | 20 | 30>(15);
    const [currentPage, setCurrentPage] = useState(1);
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');

    // Server-side search state
    const [serverSearchResults, setServerSearchResults] = useState<Product[]>([]);
    const [serverSearchTotal, setServerSearchTotal] = useState(0);
    const [serverSearching, setServerSearching] = useState(false);
    const serverSearchAbort = useRef<AbortController | null>(null);

    // Debounce search term
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchTerm(searchTerm);
        }, 400);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const [purchaseAnimation, setPurchaseAnimation] = useState<'nova_compra' | 'lancamento' | null>(null);

    // Server-side search effect
    const useServerSearch = debouncedSearchTerm.trim().length > 0;
    const [searchTrigger, setSearchTrigger] = useState(0);

    const refreshSearch = useCallback(async () => {
        if (!useServerSearch) {
            setServerSearchResults([]);
            setServerSearchTotal(0);
            return;
        }

        // Cancel previous request
        if (serverSearchAbort.current) serverSearchAbort.current.abort();
        const abortController = new AbortController();
        serverSearchAbort.current = abortController;

        const stockMap: Record<string, string> = { 'Em estoque': 'in_stock', 'Sem estoque': 'out_of_stock', 'Todos': 'all' };

        setServerSearching(true);
        try {
            const result = await searchProductsRPC({
                query: debouncedSearchTerm.trim(),
                stockFilter: (stockMap[filters.stock] || 'in_stock') as any,
                conditionFilter: filters.condition,
                locationFilter: filters.location,
                typeFilter: filters.type,
                sortOrder: 'relevance',
                limit: itemsPerPage,
                offset: (currentPage - 1) * itemsPerPage
            });
            if (!abortController.signal.aborted) {
                setServerSearchResults(result.products);
                setServerSearchTotal(result.totalCount);
            }
        } catch (err) {
            if (!abortController.signal.aborted) {
                console.warn('Server search failed, keeping client-side:', err);
            }
        } finally {
            if (!abortController.signal.aborted) {
                setServerSearching(false);
            }
        }
    }, [useServerSearch, debouncedSearchTerm, filters, currentPage, itemsPerPage]);

    useEffect(() => {
        if (!useServerSearch) {
            setServerSearchResults([]);
            setServerSearchTotal(0);
            return;
        }

        refreshSearch();

        return () => {
            if (serverSearchAbort.current) serverSearchAbort.current.abort();
        };
    }, [useServerSearch, debouncedSearchTerm, filters, currentPage, itemsPerPage, searchTrigger, refreshSearch]);


    const [isNewPurchaseModalOpen, setIsNewPurchaseModalOpen] = useState(false);
    const [stockInPurchase, setStockInPurchase] = useState<PurchaseOrder | null>(null);
    const [purchaseToView, setPurchaseToView] = useState<PurchaseOrder | null>(null);
    const [purchaseToEdit, setPurchaseToEdit] = useState<PurchaseOrder | null>(null);
    const [purchaseToDelete, setPurchaseToDelete] = useState<PurchaseOrder | null>(null);
    const [purchaseToUpdateFinance, setPurchaseToUpdateFinance] = useState<PurchaseOrder | null>(null);
    const [purchaseToRevert, setPurchaseToRevert] = useState<PurchaseOrder | null>(null);
    const [purchaseSearchTerm, setPurchaseSearchTerm] = useState('');
    const [startDate, setStartDate] = useState(getInitialMonthStart());
    const [endDate, setEndDate] = useState(getInitialMonthEnd());
    const [purchaseSortOrder, setPurchaseSortOrder] = useState<'newest' | 'oldest'>('newest');
    const [statusFilter, setStatusFilter] = useState('Todos');
    const [activePeriod, setActivePeriod] = useState<'hoje' | 'semana' | 'mes'>('mes');
    const [purchasesPerPage, setPurchasesPerPage] = useState<15 | 30 | 50>(15);
    const [currentPurchasePage, setCurrentPurchasePage] = useState(1);
    const [revertBlockedInfo, setRevertBlockedInfo] = useState<{ purchase: PurchaseOrder, soldProducts: any[] } | null>(null);


    const fetchData = useCallback(async (silent = false, retryCount = 0) => {
        if (!silent) setLoading(true);
        try {
            // 1. Fetch metadata (lighter requests) - Tier 1
            const [
                usersData, suppliersData, brandsData, categoriesData,
                modelsData, gradesData, gradeValuesData, storageLocationsData
            ] = await Promise.all([
                getUsers(), getSuppliers(), getBrands(), getCategories(),
                getProductModels(), getGrades(), getGradeValues(), getStorageLocations()
            ]);

            setUsers(usersData);
            setSuppliers(suppliersData);
            setBrands(brandsData);
            setCategories(categoriesData);
            setProductModels(modelsData);
            setGrades(gradesData);
            setGradeValues(gradeValuesData);
            setStorageLocations(storageLocationsData || []);

            // 2. Fetch main data (CRITICAL) - Tier 2A
            // OPTIMIZATION: We exclude heavy JSONB history columns here as they are only needed
            // in the History Modal (which can fetch them on demand or via a specific call).
            const productSelect = 'id,sku,brand,category,model,price,wholesalePrice,costPrice,additionalCostPrice,stock,minimumStock,serialNumber,imei1,imei2,batteryHealth,condition,warranty,createdAt,updatedAt,createdBy,createdByName,color,storageLocation,storage,purchaseOrderId,purchaseItemId,supplierId,origin,commission_enabled,commission_type,commission_value,discount_limit_type,discount_limit_value,barcodes';

            const productsData = await getProducts({ select: productSelect });
            setProducts(productsData);

            // Once main data (Products) is ready, clear primary loader to show the UI
            if (!silent) setLoading(false);

            // 3. Fetch auxiliary background data - Tier 2B (Does not block initial view)
            Promise.all([
                getCustomers(false),
                getPurchaseOrders(),
                getSales(undefined, undefined, getInitialMonthStart())
            ]).then(([customersData, purchasesData, salesData]) => {
                setCustomers(customersData);
                setPurchases(purchasesData);
                setSales(salesData);
            }).catch(err => {
                console.warn('Products: Background data fetch failed:', err);
            });


        } catch (error: any) {
            const isAbort = error?.name === 'AbortError' || error?.message?.includes('aborted');
            if (isAbort) {
                console.warn('Products: Fetch aborted.');
            } else {
                console.error('Products: Error fetching data:', error);

                // Auto-retry once after short delay (handles reconnection issues after idle)
                if (retryCount < 1) {
                    setTimeout(() => fetchData(silent, retryCount + 1), 2000);
                    return;
                }

                if (!silent) showToast('Erro ao carregar dados do estoque.', 'error');
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        fetchData();

        const handleCompanyUpdate = () => {
            if (document.visibilityState !== 'visible') return;
            fetchData(true);
            setSearchTrigger(t => t + 1);
        };
        window.addEventListener('company-data-updated', handleCompanyUpdate);

        const handleSmartReload = () => {
            if (document.visibilityState !== 'visible') return;
            fetchData(true);
            setSearchTrigger(t => t + 1);
        };
        window.addEventListener('app-reloadData', handleSmartReload);

        const bc = new BroadcastChannel('app-updates');
        bc.onmessage = (event) => {
            if (event.data === 'company-data-updated') {
                fetchData(true);
                setSearchTrigger(t => t + 1);
            }
        };

        return () => {
            window.removeEventListener('company-data-updated', handleCompanyUpdate);
            window.removeEventListener('app-reloadData', handleSmartReload);
            bc.close();
        };
    }, [fetchData]);

    const availableTabs = useMemo(() => {
        const tabs = [];
        if (permissions?.canAccessEstoque) {
            tabs.push({ id: 'estoque', label: 'Estoque' });
        }
        if (permissions?.canViewPurchases) {
            tabs.push({ id: 'compras', label: 'Compras' });
        }
        return tabs;
    }, [permissions]);

    useEffect(() => {
        if (availableTabs.length > 0 && !availableTabs.find(t => t.id === activeTab)) {
            setActiveTab(availableTabs[0].id as 'estoque' | 'compras');
        }
    }, [availableTabs, activeTab]);

    const soldProductIds = useMemo(() => {
        // Consider any product in a non-cancelled sale as "sold" or "reserved"
        return new Set(sales.filter(s => s.status !== 'Cancelada').flatMap(s => s.items).map(i => String(i.productId)));
    }, [sales]);

    const tradeInProductIds = useMemo(() => {
        const ids = new Set<string>();
        sales.filter(s => s.status !== 'Cancelada').forEach(s => {
            (s.payments || []).forEach(p => {
                if ((p.method === 'Aparelho na Troca' || p.tradeInDetails) && p.tradeInDetails?.productId) {
                    ids.add(String(p.tradeInDetails.productId));
                }
            });
        });
        return ids;
    }, [sales]);

    const isTradeInProduct = useCallback((p: Product) => {
        return p.origin === 'Troca' || 
               p.origin === 'Comprado de Cliente' || 
               tradeInProductIds.has(String(p.id)) ||
               (Array.isArray(p.stockHistory) && p.stockHistory.some((h: any) => h && (h.reason === 'Entrou em uma troca' || h.reason === 'Recompra (Troca)')));
    }, [tradeInProductIds]);

    // Auto-heal: Ensure products entered via trade-in have origin = 'Troca' in DB if not set
    useEffect(() => {
        if (products.length === 0 || tradeInProductIds.size === 0) return;
        const toFix = products.filter(p => tradeInProductIds.has(String(p.id)) && p.origin !== 'Troca');
        if (toFix.length > 0) {
            toFix.forEach(p => { p.origin = 'Troca'; });
            supabase
                .from('products')
                .update({ origin: 'Troca' })
                .in('id', toFix.map(p => p.id))
                .then(({ error }) => {
                    if (error) console.warn('[Products] Falha ao corrigir origin de troca em lote:', error.message);
                });
        }
    }, [products, tradeInProductIds]);

    // Client-side filter (used when NO search term is active)
    const filteredProductsLocal = useMemo(() => {
        if (useServerSearch) return []; // Skip heavy computation when server handles it

        const filtered = products.filter(p => {
            const stockMatch = filters.stock === 'Todos' ? true : filters.stock === 'Em estoque' ? p.stock > 0 : p.stock === 0;
            const conditionMatch = filters.condition === 'Todos' ? true : p.condition === filters.condition;
            const locationMatch = filters.location === 'Todos' ? true : p.storageLocation === filters.location;

            let typeMatch = true;
            if (filters.type === 'Produtos Apple') {
                typeMatch = (p.brand || '').toLowerCase() === 'apple';
            } else if (filters.type === 'Produtos Variados') {
                typeMatch = (p.brand || '').toLowerCase() !== 'apple';
            } else if (filters.type === 'Produtos de troca') {
                typeMatch = isTradeInProduct(p);
            } else if (filters.type === 'Estoque baixo') {
                typeMatch = true;
            } else if (filters.type === 'Com Comissão') {
                typeMatch = p.commission_enabled === true;
            }

            return stockMatch && conditionMatch && locationMatch && typeMatch;
        });

        // Grouping Logic for Non-Unique Products
        const groupedMap = new Map<string, Product>();
        const finalResults: Product[] = [];

        for (let i = 0; i < filtered.length; i++) {
            const p = filtered[i];
            const isUnique = !!((p.serialNumber || '').trim() || (p.imei1 || '').trim() || (p.imei2 || '').trim());
            const hasVariations = p.variations && p.variations.length > 0;

            if (isUnique || hasVariations) {
                finalResults.push(p);
            } else {
                const key = `${p.model}|${p.brand}|${p.color}|${p.storage}|${p.condition}|${p.warranty}|${p.price}-${p.costPrice || 0}-${p.wholesalePrice || 0}|${p.supplierId}|${p.storageLocation}`;
                const existing = groupedMap.get(key);
                if (!existing) {
                    groupedMap.set(key, { ...p });
                } else {
                    existing.stock += p.stock;
                }
            }
        }

        let combinedList = [...finalResults, ...Array.from(groupedMap.values())];

        if (filters.type === 'Estoque baixo') {
            combinedList = combinedList.filter(p => {
                const isUnique = !!((p.serialNumber || '').trim() || (p.imei1 || '').trim() || (p.imei2 || '').trim());
                const isLow = p.stock > 0 && p.minimumStock !== undefined && p.stock <= p.minimumStock;
                return !isUnique && isLow;
            });
        }

        return combinedList.sort((a, b) => {
            if (inventorySortOrder === 'newest') {
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            }
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        });
    }, [products, filters, inventorySortOrder, useServerSearch]);

    // Pagination: server handles pagination when searching
    const totalPages = useMemo(() => {
        if (useServerSearch) return Math.ceil(serverSearchTotal / itemsPerPage);
        return Math.ceil(filteredProductsLocal.length / itemsPerPage);
    }, [useServerSearch, serverSearchTotal, filteredProductsLocal.length, itemsPerPage]);

    const paginatedProducts = useMemo(() => {
        if (useServerSearch) return serverSearchResults; // Already paginated by server
        const startIndex = (currentPage - 1) * itemsPerPage;
        return filteredProductsLocal.slice(startIndex, startIndex + itemsPerPage);
    }, [useServerSearch, serverSearchResults, filteredProductsLocal, currentPage, itemsPerPage]);

    // Reset to page 1 when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filters, inventorySortOrder]);

    const productMap = useMemo(() => products.reduce((acc, p) => ({ ...acc, [p.id]: p }), {} as Record<string, Product>), [products]);
    const userMap = useMemo(() => users.reduce((acc, u) => ({ ...acc, [u.id]: u }), {} as Record<string, User>), [users]);

    const handleFilterChange = (filterName: keyof typeof filters, value: string) => setFilters(prev => ({ ...prev, [filterName]: value }));

    const handleOpenProductModal = (product: Partial<Product> | null = null) => {
        setEditingProduct(product ? { ...product } : {});
        setIsProductModalOpen(true);
    };
    const handleCloseProductModal = () => { setIsProductModalOpen(false); };
    const handleSaveProduct = async (productData: any) => {
        try {
            let savedProduct: Product | null = null;
            if (editingProduct && 'id' in editingProduct) {
                savedProduct = await updateProduct({ ...editingProduct, ...productData } as Product, user?.id, user?.name);
                showToast('Produto atualizado com sucesso!', 'success');
            } else {
                const newProductData = { ...productData };
                savedProduct = await addProduct(newProductData, user?.id, user?.name);
                showToast('Produto adicionado com sucesso!', 'success');
            }

            // Atualização imediata no estado local da interface (tanto na lista geral quanto no resultado de busca)
            if (savedProduct) {
                const updated = savedProduct;
                setProducts(prev => {
                    const idx = prev.findIndex(p => p.id === updated.id);
                    if (idx >= 0) {
                        const copy = [...prev];
                        copy[idx] = { ...copy[idx], ...updated };
                        return copy;
                    }
                    return [updated, ...prev];
                });
                setServerSearchResults(prev => prev.map(p => p.id === updated.id ? { ...p, ...updated } : p));
            }

            handleCloseProductModal();
            // Recarrega todos os dados do banco para garantir total sincronização
            await fetchData(true);
            setSearchTrigger(t => t + 1);
        } catch (error: any) {
            showToast(error.message || 'Erro ao salvar produto.', 'error');
        }
    };
    const handleOpenDeleteModal = (product: Product) => {
        if (soldProductIds.has(product.id) && product.stock === 0) {
            showToast('Não é possível excluir um produto que já foi vendido e está com estoque zero. Você deve cancelar a venda primeiro para que o produto retorne ao estoque.', 'warning');
            return;
        }
        setProductToDelete(product);
        setIsDeleteModalOpen(true);
    };
    const handleDeleteConfirm = async () => {
        if (!productToDelete) return;
        try {
            await deleteProduct(productToDelete.id, user?.id, user?.name);
            showToast('Produto excluído com sucesso!', 'success');
            const deletedId = productToDelete.id;
            setProducts(prev => prev.filter(p => p.id !== deletedId));
            setServerSearchResults(prev => prev.filter(p => p.id !== deletedId));
            setIsDeleteModalOpen(false);
            setProductToDelete(null);
            await fetchData(true);
            setSearchTrigger(t => t + 1);
        } catch (error) { showToast('Erro ao excluir produto.', 'error'); }
    };
    const handleViewHistory = async (product: Product) => {
        setProductForHistory(product);
        try {
            const sales = await getProductSalesHistory(product.id);
            setProductSalesHistory(sales); setIsHistoryModalOpen(true);
        } catch (error) { showToast('Erro ao carregar histórico de vendas.', 'error'); }
    };
    const handleBulkUpdate = async (updates: { id: string; price?: number; costPrice?: number; wholesalePrice?: number; commission_enabled?: boolean; commission_type?: 'fixed' | 'percentage'; commission_value?: number; discount_limit_type?: 'fixed' | 'percentage'; discount_limit_value?: number }[]) => {
        try {
            await updateMultipleProducts(updates, user?.id, user?.name);
            showToast(`${updates.length} produtos atualizados com sucesso!`, 'success');
            setIsBulkUpdateModalOpen(false);
            await fetchData(true);
            setSearchTrigger(t => t + 1);
        } catch (error) { showToast('Erro ao atualizar produtos em massa.', 'error'); }
    };

    const handleBulkLocationUpdate = async (updates: { id: string; storageLocation: string, quantityToMove?: number }[]) => {
        try {
            await updateMultipleProducts(updates, user?.id, user?.name);
            showToast(`Local de estoque atualizado para ${updates.length} produto(s)!`, 'success');
            setIsBulkLocationUpdateModalOpen(false);
            await fetchData(true);
            setSearchTrigger(t => t + 1);
        } catch (error) { showToast('Erro ao atualizar local em massa.', 'error'); }
    };

    const handleOpenStockUpdateModal = (product: Product) => {
        setProductForStockUpdate(product);
        setIsUpdateStockModalOpen(true);
    };

    const handleStockUpdateSave = async (productToUpdate: Product, newStock: number) => {
        try {
            await updateProductStock(productToUpdate.id, newStock);
            showToast('Estoque atualizado com sucesso!', 'success');
            setIsUpdateStockModalOpen(false);
            setProductForStockUpdate(null);
            setProducts(prev => prev.map(p => p.id === productToUpdate.id ? { ...p, stock: newStock } : p));
            setServerSearchResults(prev => prev.map(p => p.id === productToUpdate.id ? { ...p, stock: newStock } : p));
            await fetchData(true);
            setSearchTrigger(t => t + 1);
        } catch (error: any) {
            showToast(error.message || 'Erro ao atualizar o estoque.', 'error');
        }
    };


    const getConditionTagClasses = (condition: ProductCondition) => {
        switch (condition) {
            case 'Novo': return 'bg-blue-100 text-blue-800 border border-blue-200';
            case 'Seminovo': return 'bg-amber-100 text-amber-800 border border-amber-200';
            case 'CPO': return 'bg-purple-100 text-purple-800 border border-purple-200';
            case 'Openbox': return 'bg-teal-100 text-teal-800 border border-teal-200';
            case 'Reservado': return 'bg-yellow-100 text-yellow-700 border border-yellow-200';
            default: return 'bg-gray-100 text-gray-800 border border-gray-200';
        }
    };

    const handleAddNewSupplier = async (supplierData: Omit<Supplier, 'id'>): Promise<Supplier | null> => {
        try {
            const newSupplier = await addSupplier(supplierData);
            setSuppliers(prev => [...prev, newSupplier]);
            showToast('Fornecedor adicionado com sucesso!', 'success');
            return newSupplier;
        } catch (error) {
            showToast('Erro ao adicionar fornecedor.', 'error');
            return null;
        }
    };

    const handlePeriodChange = (period: 'hoje' | 'semana' | 'mes') => {
        setActivePeriod(period);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (period === 'hoje') {
            const todayStr = toDateValue(today);
            setStartDate(todayStr);
            setEndDate(todayStr);
        } else if (period === 'semana') {
            const firstDayOfWeek = new Date(today.setDate(today.getDate() - today.getDay()));
            const lastDayOfWeek = new Date(firstDayOfWeek);
            lastDayOfWeek.setDate(lastDayOfWeek.getDate() + 6);
            setStartDate(toDateValue(firstDayOfWeek));
            setEndDate(toDateValue(lastDayOfWeek));
        } else if (period === 'mes') {
            setStartDate(getInitialMonthStart());
            setEndDate(getInitialMonthEnd());
        }
    };

    const handleCopyLocatorId = (locatorId: string) => {
        navigator.clipboard.writeText(locatorId).then(() => {
            showToast('Localizador copiado!', 'success');
        }).catch(err => {
            showToast('Falha ao copiar.', 'error');
        });
    };

    const filteredPurchases = useMemo(() => {
        const filtered = purchases.filter(p => {
            const lowerSearch = purchaseSearchTerm.toLowerCase();
            const searchMatch = lowerSearch === '' ||
                (p.supplierName || '').toLowerCase().includes(lowerSearch) ||
                (p.displayId || '').toString().includes(lowerSearch) ||
                (p.locatorId || '').toLowerCase().includes(lowerSearch);

            const statusMatch = statusFilter === 'Todos' ||
                (statusFilter === 'Não lançada' ? p.stockStatus === 'Pendente' : (
                    statusFilter === 'Lançada e Paga' ? (p.stockStatus === 'Lançado' && p.financialStatus === 'Pago') : (
                        statusFilter === 'Cancelada' ? (p.status === 'Cancelada') : (
                            p.status === statusFilter ||
                            p.stockStatus === statusFilter ||
                            p.financialStatus === statusFilter
                        )
                    )
                ));

            const d = new Date(p.purchaseDate);
            const purchaseDate = isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const dateMatch = purchaseDate >= startDate && purchaseDate <= endDate;

            return searchMatch && statusMatch && dateMatch;
        });

        return [...filtered].sort((a, b) => {
            if (purchaseSortOrder === 'newest') {
                return new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime();
            }
            return new Date(a.purchaseDate).getTime() - new Date(b.purchaseDate).getTime();
        });
    }, [purchases, purchaseSearchTerm, statusFilter, purchaseSortOrder, startDate, endDate]);

    // Pagination logic for purchases
    const totalPurchasePages = useMemo(() => Math.ceil(filteredPurchases.length / purchasesPerPage), [filteredPurchases.length, purchasesPerPage]);
    const paginatedPurchases = useMemo(() => {
        const startIndex = (currentPurchasePage - 1) * purchasesPerPage;
        return filteredPurchases.slice(startIndex, startIndex + purchasesPerPage);
    }, [filteredPurchases, currentPurchasePage, purchasesPerPage]);

    // Reset current purchase page when filters change
    useEffect(() => {
        setCurrentPurchasePage(1);
    }, [purchaseSearchTerm, statusFilter, purchaseSortOrder, startDate, endDate]);

    const handlePrintPurchaseLabels = async (purchase: PurchaseOrder) => {
        if (!permissions?.canAccessEstoque && !permissions?.canViewPurchases) {
            showToast('Você não tem permissão para imprimir etiquetas.', 'error');
            return;
        }

        if (purchase.status === 'Cancelada' || purchase.stockStatus === 'Cancelada') {
            showToast('Não é possível imprimir etiquetas de uma compra cancelada.', 'warning');
            return;
        }

        try {
            const productsForLabels = await getProductsByPurchaseForLabels(purchase.id);
            if (productsForLabels.length === 0) {
                showToast('Nenhum produto encontrado nesta compra.', 'warning');
                return;
            }
            setLabelGeneratorPreSelected(productsForLabels);
            setIsLabelGeneratorModalOpen(true);
        } catch (error) {
            showToast('Erro ao buscar produtos para impressão de etiquetas.', 'error');
        }
    };

    const handleOpenEditPurchaseModal = (purchase: PurchaseOrder) => { setPurchaseToEdit(purchase); setIsNewPurchaseModalOpen(true); };

    const handleCloseNewPurchaseModal = (refresh: boolean) => {
        setIsNewPurchaseModalOpen(false);
        setPurchaseToEdit(null);
        if (refresh) {
            fetchData();
            setActiveTab('compras');
            setPurchaseAnimation('nova_compra');
            setTimeout(() => setPurchaseAnimation(null), 2500);
        }
    };

    const handleCloseStockInModal = (refresh: boolean) => {
        setStockInPurchase(null);
        if (refresh) {
            fetchData();
            setActiveTab('compras');
            setPurchaseAnimation('lancamento');
            setTimeout(() => setPurchaseAnimation(null), 2500);
        }
    };

    const handleDeletePurchase = async (reason: string) => {
        if (!purchaseToDelete) return;

        const isLaunched = purchaseToDelete.stockStatus === 'Lançado' || purchaseToDelete.stockStatus === 'Parcialmente Lançado';
        const soldItemsFromPurchase = products.filter(prod => prod.purchaseOrderId === purchaseToDelete.id && soldProductIds.has(prod.id) && prod.stock === 0);
        const hasSoldProducts = soldItemsFromPurchase.length > 0;

        if (hasSoldProducts) {
            const soldWithSales = soldItemsFromPurchase.map(prod => {
                const sale = sales.find(s => s.items.some(item => item.productId === prod.id));
                const customer = customers.find(c => c.id === sale?.customerId);
                return {
                    ...prod,
                    saleId: sale?.id || 'N/A',
                    customerName: customer?.name || 'Cliente não encontrado'
                };
            });
            setRevertBlockedInfo({ purchase: purchaseToDelete, soldProducts: soldWithSales });
            setPurchaseToDelete(null);
            return;
        }

        try {
            if (isLaunched) {
                // Operation is CANCEL
                await cancelPurchaseOrder(purchaseToDelete.id, reason, user?.id || 'system', user?.name || 'Sistema');
                showToast('Compra cancelada com sucesso!', 'success');
            } else {
                // Operation is DELETE
                await deletePurchaseOrder(purchaseToDelete.id, user?.id || 'system', user?.name || 'Sistema');
                showToast('Compra excluída com sucesso!', 'success');
            }
            setPurchaseToDelete(null);
            fetchData();
        } catch (error: any) {
            showToast(error.message || 'Erro ao processar operação.', 'error');
        }
    };
    const handleFinanceToggle = async () => {
        if (!purchaseToUpdateFinance) return;
        try {
            await updatePurchaseFinancialStatus(purchaseToUpdateFinance.id);
            showToast('Status financeiro atualizado!', 'success');
            setPurchaseToUpdateFinance(null); fetchData();
        } catch (error) { showToast('Erro ao atualizar status financeiro.', 'error'); }
    };
    const handleAttemptRevert = (p: PurchaseOrder) => {
        const soldItems = products.filter(prod => prod.purchaseOrderId === p.id && soldProductIds.has(prod.id) && prod.stock === 0);

        if (soldItems.length > 0) {
            const soldWithSales = soldItems.map(prod => {
                const sale = sales.find(s => s.items.some(item => item.productId === prod.id));
                const customer = customers.find(c => c.id === sale?.customerId);
                return {
                    ...prod,
                    saleId: sale?.id || 'N/A',
                    customerName: customer?.name || 'Cliente não encontrado'
                };
            });
            setRevertBlockedInfo({ purchase: p, soldProducts: soldWithSales });
        } else {
            setPurchaseToRevert(p);
        }
    };

    const handleRevertPurchase = async () => {
        if (!purchaseToRevert) return;

        // Backup current products to draft before reverting
        try {
            const productsToSave = products.filter(p => p.purchaseOrderId === purchaseToRevert.id);
            if (productsToSave.length > 0) {
                const draftDetails = productsToSave.map(p => {
                    const finalCost = (p.costPrice || 0) + (p.additionalCostPrice || 0);
                    let markup = null;
                    if (finalCost > 0 && p.price > 0) {
                        markup = parseFloat((((p.price / finalCost) - 1) * 100).toFixed(2));
                    }

                    return {
                        purchaseItemId: p.purchaseItemId,
                        itemDescription: p.model,
                        serialNumber: p.serialNumber || '',
                        imei1: p.imei1 || '',
                        imei2: p.imei2 || '',
                        condition: p.condition,
                        batteryHealth: p.batteryHealth || 100,
                        warranty: p.warranty,
                        storageLocation: p.storageLocation,
                        costPrice: p.costPrice || 0,
                        additionalCostPrice: p.additionalCostPrice || 0,
                        markup: markup,
                        salePrice: p.price,
                        wholesalePrice: p.wholesalePrice,
                        quantity: p.stock,
                        minimumStock: p.minimumStock,
                        isApple: p.brand === 'Apple',
                        barcode: p.barcodes && p.barcodes.length > 0 ? p.barcodes[0] : '',
                        controlByBarcode: false
                    };
                });
                localStorage.setItem(`stock_launch_draft_${purchaseToRevert.id}`, JSON.stringify(draftDetails));
            }
        } catch (e) {
            console.error('Erro ao salvar backup do rascunho', e);
        }

        try {
            await revertPurchaseLaunch(purchaseToRevert.id);
            showToast('Lançamento da compra revertido com sucesso!', 'success');
            setPurchaseToRevert(null);
            fetchData();
        } catch (error) {
            showToast('Erro ao reverter o lançamento.', 'error');
        }
    };
    const associatedProducts = useMemo(() => { if (!purchaseToView) return []; return products.filter(p => p.purchaseOrderId === purchaseToView.id); }, [products, purchaseToView]);

    const getStockStatusType = (status: StockStatus): 'success' | 'warning' | 'danger' | 'default' => {
        switch (status) {
            case 'Lançado': return 'success';
            case 'Cancelada': return 'danger';
            case 'Pendente': return 'warning';
            case 'Parcialmente Lançado': return 'warning';
            default: return 'warning';
        }
    };

    const getFinancialStatusType = (status: FinancialStatus): 'warning' | 'success' => {
        return status === 'Pendente' ? 'warning' : 'success';
    };

    const comprasKpi = useMemo(() => {
        const dateFiltered = purchases.filter(p => {
            const d = new Date(p.purchaseDate);
            const purchaseDate = isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            return purchaseDate >= startDate && purchaseDate <= endDate;
        });
        return {
            count: dateFiltered.length,
            total: dateFiltered.reduce((sum, p) => sum + p.total, 0),
        }
    }, [purchases, startDate, endDate]);


    const renderEstoqueTab = () => (
        <div className="w-full space-y-6">
            <div className="bg-surface rounded-3xl border border-border shadow-sm p-4 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                    {permissions?.canCreatePurchase && (
                        <button
                            onClick={() => setIsNewPurchaseModalOpen(true)}
                            className="h-10 px-4 bg-gray-800 text-white rounded-xl font-bold flex items-center gap-2 text-[11px] hover:bg-gray-700 transition-all active:scale-95 shadow-sm uppercase tracking-wider"
                        >
                            <PlusIcon className="h-5 w-5" /> Nova compra
                        </button>
                    )}
                    {permissions?.canBulkUpdatePrices && (
                        <button
                            onClick={() => setIsBulkUpdateModalOpen(true)}
                            className="h-10 px-4 bg-blue-50 text-blue-700 rounded-xl hover:bg-blue-100/80 text-[11px] font-bold flex items-center gap-2 transition-all active:scale-95 border border-blue-100 uppercase tracking-wider group"
                        >
                            <TagIcon className="h-5 w-5 text-blue-500 group-hover:text-blue-600 transition-colors" /> Atualização de preço
                        </button>
                    )}
                    {permissions?.canBulkUpdateLocations && (
                        <button
                            onClick={() => setIsBulkLocationUpdateModalOpen(true)}
                            className="h-10 px-4 bg-emerald-50 text-emerald-700 rounded-xl hover:bg-emerald-100/80 text-[11px] font-bold flex items-center gap-2 transition-all active:scale-95 border border-emerald-100 uppercase tracking-wider group"
                        >
                            <MapPinIcon className="h-5 w-5 text-emerald-600 group-hover:text-emerald-700 transition-colors" /> Atualização de local
                        </button>
                    )}
                    {permissions?.canCompareStock && (
                        <button
                            onClick={() => setIsStockComparisonModalOpen(true)}
                            className="h-10 px-4 bg-yellow-50 text-yellow-700 rounded-xl hover:bg-yellow-100/80 text-[11px] font-bold flex items-center gap-2 transition-all active:scale-95 border border-yellow-200 uppercase tracking-wider group"
                        >
                            <ArrowsUpDownIcon className="h-5 w-5 text-yellow-500 group-hover:text-yellow-600 transition-colors" />
                            Comparar Estoques
                        </button>
                    )}
                    {permissions?.canAccessStockMovement && (
                        <button
                            onClick={() => setIsStockMovementModalOpen(true)}
                            className="h-10 px-4 bg-orange-50 text-orange-700 rounded-xl hover:bg-orange-100/80 text-[11px] font-bold flex items-center gap-2 transition-all active:scale-95 border border-orange-200 uppercase tracking-wider group"
                        >
                            <ClockIcon className="h-5 w-5 text-orange-500 group-hover:text-orange-600 transition-colors" />
                            Movimentação de estoque
                        </button>
                    )}
                    {permissions?.canManageParameters && (
                        <Link
                            to="/company?tab=parametros"
                            className="h-10 px-4 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 text-[11px] font-bold flex items-center gap-2 transition-all active:scale-95 border border-gray-200 uppercase tracking-wider group"
                        >
                            <Cog6ToothIcon className="h-5 w-5 text-gray-500 group-hover:text-gray-700 transition-colors" /> Parâmetros
                        </Link>
                    )}
                    {permissions?.canGenerateLabels && (
                        <button
                            onClick={() => setIsLabelGeneratorModalOpen(true)}
                            className="h-10 px-4 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 text-[11px] font-bold flex items-center gap-2 transition-all active:scale-95 border border-gray-200 uppercase tracking-wider"
                        >
                            <TicketIcon className="h-5 w-5 text-gray-500" /> Etiquetas
                        </button>
                    )}
                    <div className="flex-grow"></div>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest opacity-70">TOTAL: {useServerSearch ? serverSearchTotal : filteredProductsLocal.length}{serverSearching ? '...' : ''}</p>
                </div>
                <div className="flex flex-wrap items-end gap-4 justify-between">
                    <div className="flex flex-wrap items-end gap-4 flex-grow w-full md:w-auto">
                        <div className="flex-1 min-w-[120px]">
                            <label className="block text-xs font-medium text-muted mb-1 ml-1 text-center sm:text-left">Status</label>
                            <select value={filters.stock} onChange={e => handleFilterChange('stock', e.target.value)} className="w-full h-10 px-4 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all text-gray-600 font-medium shadow-sm hover:border-gray-300">
                                <option>Todos</option><option>Em estoque</option><option>Sem estoque</option>
                            </select>
                        </div>
                        <div className="flex-1 min-w-[120px]">
                            <label className="block text-xs font-medium text-muted mb-1 ml-1 text-center sm:text-left">Condição</label>
                            <select value={filters.condition} onChange={e => handleFilterChange('condition', e.target.value)} className="w-full h-10 px-4 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all text-gray-600 font-medium shadow-sm hover:border-gray-300">
                                <option value="Todos">Todos</option>
                                <option>Novo</option>
                                <option>Seminovo</option>
                                <option>CPO</option>
                                <option>Openbox</option>
                                <option>Reservado</option>
                            </select>
                        </div>
                        <div className="flex-1 min-w-[120px]">
                            <label className="block text-xs font-medium text-muted mb-1 ml-1 text-center sm:text-left">Local</label>
                            <select value={filters.location} onChange={e => handleFilterChange('location', e.target.value)} className="w-full h-10 px-4 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all text-gray-600 font-medium shadow-sm hover:border-gray-300">
                                <option value="Todos">Todos</option>
                                {storageLocations.map(loc => (
                                    <option key={loc.id} value={loc.name}>{loc.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="flex-1 min-w-[130px]">
                            <label className="block text-xs font-medium text-muted mb-1 ml-1 text-center sm:text-left">Tipo de Produto</label>
                            <select value={filters.type} onChange={e => handleFilterChange('type', e.target.value)} className="w-full h-10 px-4 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all text-gray-600 font-medium shadow-sm hover:border-gray-300">
                                <option value="Todos">Todos</option>
                                <option value="Produtos Apple">Produtos Apple</option>
                                <option value="Produtos Variados">Produtos Variados</option>
                                <option value="Produtos de troca">Produtos de troca</option>
                                <option value="Estoque baixo">Estoque baixo</option>
                                <option value="Com Comissão">Com Comissão</option>
                            </select>
                        </div>
                        <div className="relative flex-[2_2_250px] min-w-[250px]">
                            <label className="block text-xs font-medium text-muted mb-1 ml-1">Buscar produto</label>
                            <div className="relative w-full">
                                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                                <input type="text" placeholder="SKU, descricao, IMEI..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-9 pr-9 h-10 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all text-gray-700 font-medium shadow-sm hover:border-gray-300" />
                                {searchTerm && (<button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 transition-colors" aria-label="Limpar busca"><XCircleIcon className="h-5 w-5" /></button>)}
                            </div>
                        </div>
                    </div>
                    <div className="flex items-end gap-3 w-full md:w-auto justify-end">
                        <div className="flex-1 md:flex-none min-w-[110px]">
                            <label className="block text-xs font-medium text-muted mb-1 ml-1">Por página</label>
                            <div className="relative">
                                <select
                                    value={itemsPerPage}
                                    onChange={e => { setItemsPerPage(Number(e.target.value) as 15 | 20 | 30); setCurrentPage(1); }}
                                    className="w-full pl-4 pr-10 h-10 border border-gray-200 rounded-xl text-sm bg-white appearance-none font-bold text-gray-600 focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 outline-none cursor-pointer shadow-sm hover:border-gray-300 transition-all"
                                >
                                    <option value={15}>15</option>
                                    <option value={20}>20</option>
                                    <option value={30}>30</option>
                                </select>
                                <ChevronDownIcon className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                            </div>
                        </div>
                        <button
                            onClick={() => setInventorySortOrder(o => o === 'newest' ? 'oldest' : 'newest')}
                            className="h-10 px-4 bg-gray-100/50 text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-100 hover:text-gray-900 flex items-center justify-center gap-2 text-sm font-bold shadow-sm transition-all"
                        >
                            <ArrowsUpDownIcon className="h-4 w-4" />
                            <span>{inventorySortOrder === 'newest' ? 'Mais Recentes' : 'Mais Antigos'}</span>
                        </button>
                    </div>
                </div>
            </div>
            <div className="bg-surface rounded-3xl border border-border shadow-sm">
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-sm text-left text-muted whitespace-nowrap">
                        <thead className="text-[10px] font-bold text-gray-900 uppercase bg-gray-50/50 border-b border-white/20">
                            <tr>
                                <th scope="col" className="px-2 py-2 text-center font-bold">ESTOQUE</th>
                                <th scope="col" className="px-2 py-2 font-bold">DESCRIÇÃO</th>
                                <th scope="col" className="px-2 py-2 text-center font-bold">CONDIÇÃO</th>
                                <th scope="col" className="px-2 py-2 font-bold">LOCAL</th>
                                <th scope="col" className="px-2 py-2 font-bold">FORNECEDOR</th>
                                <th scope="col" className="px-2 py-2 font-bold">VENDA</th>
                                <th scope="col" className="px-2 py-2 font-bold">ATACADO</th>
                                <th scope="col" className="px-2 py-2 font-bold">CUSTO</th>
                                <th scope="col" className="px-2 py-2 font-bold">MARKUP</th>
                                <th scope="col" className="px-2 py-2 text-center font-bold">GARANTIA</th>
                                <th scope="col" className="px-2 py-2 text-center font-bold">CADASTRO</th>
                                <th scope="col" className="px-2 py-2 text-center font-bold">AÇÕES</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(loading || serverSearching) ? (
                                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} columns={12} />)
                            ) : paginatedProducts.length === 0 ? (
                                <tr>
                                    <td colSpan={12} className="text-center text-muted p-6">Nenhum produto encontrado.</td>
                                </tr>
                            ) : (
                                paginatedProducts.map(product => {
                                    // Calculate total cost including additional repair costs
                                    const totalCost = (product.costPrice || 0) + (product.additionalCostPrice || 0);
                                    const markup = (totalCost && totalCost > 0) ? ((product.price - totalCost) / totalCost) * 100 : 0;
                                    const supplier = suppliers.find(s => s.id === product.supplierId);
                                    const supplierLabelColor = getSupplierColorClass(supplier);

                                    let stockColorClass = 'bg-gray-100 text-gray-700 border-gray-200';
                                    const isUnique = !!((product.serialNumber || '').trim() || (product.imei1 || '').trim() || (product.imei2 || '').trim());
                                    const isLowStock = !isUnique && product.stock > 0 && product.minimumStock !== undefined && product.stock <= product.minimumStock;

                                    if (product.stock === 0) stockColorClass = 'bg-red-100 text-red-700 border-red-200';
                                    else if (isLowStock) stockColorClass = 'bg-red-100 text-red-700 border-red-200';
                                    else if (product.condition === 'Reservado') stockColorClass = 'bg-yellow-100 text-yellow-700 border-yellow-200';
                                    else if (product.stock >= 1) stockColorClass = 'bg-green-100 text-green-700 border-green-200';

                                    return (
                                        <tr key={product.id} className="bg-surface border-b border-border last:border-0 hover:bg-surface-secondary">
                                            <td className="px-2 py-2 text-center">
                                                <span className={`px-2 py-0.5 text-sm font-bold rounded-xl border ${stockColorClass}`}>{product.stock}</span>
                                            </td>
                                            <td className="px-2 py-2 font-medium text-primary whitespace-normal max-w-[350px]">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-sm truncate" title={product.model}>{product.model}</span>
                                                    {isTradeInProduct(product) && (
                                                        <span className="flex-shrink-0 px-1 py-0 text-[8px] font-bold rounded-lg bg-rose-50 text-rose-400 border border-rose-100 uppercase tracking-tighter">
                                                            Troca
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[10px] text-muted mt-0.5 leading-tight flex flex-wrap items-center gap-x-1.5 gap-y-1">
                                                    <span>SKU: {product.sku}</span>
                                                    {product.imei1 && (
                                                        <>
                                                            <span className="opacity-30">·</span>
                                                            <span>IMEI: {product.imei1}</span>
                                                        </>
                                                    )}
                                                    {product.serialNumber && (
                                                        <>
                                                            <span className="opacity-30">·</span>
                                                            <span>S/N: {product.serialNumber}</span>
                                                        </>
                                                    )}
                                                    {(product.brand || '').toLowerCase().includes('apple') && product.condition !== 'Novo' && product.condition !== 'CPO' && product.batteryHealth !== undefined && product.batteryHealth > 0 && (
                                                        <>
                                                            <span className="opacity-30">·</span>
                                                            <span className={`font-bold ${product.batteryHealth < 80 ? 'text-red-500' : 'text-green-500'}`}>
                                                                Saúde: {product.batteryHealth}%
                                                            </span>
                                                        </>
                                                    )}
                                                    {product.variations && product.variations.length > 0 && (
                                                        <>
                                                            <span className="opacity-30">·</span>
                                                            <span className="italic font-bold text-gray-800">
                                                                {product.variations.map(v => v.valueName ? `${v.gradeName}: ${v.valueName}` : v.gradeName).join(', ')}
                                                            </span>
                                                        </>
                                                    )}
                                                    {product.barcodes && product.barcodes.length > 0 && (
                                                        <>
                                                            <span className="opacity-30">·</span>
                                                            <span className="text-emerald-600 font-medium font-mono uppercase">EAN: {product.barcodes.join(', ')}</span>
                                                        </>
                                                    )}
                                                    {product.apple_warranty_until && (
                                                        <>
                                                            <span className="opacity-30">·</span>
                                                            <span className="text-blue-600 font-bold">🍎 Gar. Apple: {formatDateBR(product.apple_warranty_until)}</span>
                                                        </>
                                                    )}
                                                    {product.observations && (
                                                        <>
                                                            <span className="opacity-30">·</span>
                                                            <span className="italic text-amber-600">"{product.observations}"</span>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-2 py-2 text-center">
                                                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-xl ${getConditionTagClasses(product.condition)}`}>
                                                    {product.condition}
                                                </span>
                                            </td>
                                            <td className="px-1 py-2 text-xs text-muted">
                                                {product.storageLocation || '-'}
                                            </td>
                                            <td className="px-1 py-2">
                                                {(isTradeInProduct(product) || (supplier && supplier.linkedCustomerId)) ? (
                                                    <span className="px-1.5 py-0.5 text-[9px] font-medium rounded-xl bg-purple-100 text-purple-700 border border-purple-200">
                                                        Cliente
                                                    </span>
                                                ) : (supplier ? (
                                                    <span className={`px-1.5 py-0.5 text-[9px] font-medium rounded-xl ${supplierLabelColor}`}>
                                                        {supplier.name}
                                                    </span>
                                                ) : (product.supplier ? (
                                                    <span className={`px-1.5 py-0.5 text-[9px] font-medium rounded-xl bg-gray-100 text-gray-700 border border-gray-200`}>
                                                        {product.supplier}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted">-</span>
                                                )))}
                                            </td>
                                            <td className="px-1 py-2 font-bold text-primary text-sm">{formatCurrency(product.price)}</td>
                                            <td className="px-1 py-2 text-xs font-bold text-orange-500">{formatCurrency(product.wholesalePrice || 0)}</td>
                                            <td className="px-1 py-2 text-xs text-muted">{formatCurrency(totalCost, 'N/A')}</td>
                                            <td className={`px-1 py-2 text-sm font-bold ${markup >= 0 ? 'text-success' : 'text-danger'}`}>{markup.toFixed(0)}%</td>
                                            <td className="px-2 py-2 text-center text-xs">{(product as any).warranty || (product as any).warranty_period || (product as any).garantia || '-'}</td>
                                            <td className="px-2 py-2">
                                                <div className="flex flex-col text-[10px] text-gray-700 leading-tight items-center font-medium">
                                                    <span>{new Date(product.createdAt).toLocaleDateString('pt-BR')}</span>
                                                    <span>{new Date(product.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                                                    <span className="font-bold text-gray-900 truncate max-w-[80px] mt-0.5" title={userMap[product.createdBy]?.name || product.createdByName || (product.createdBy === 'Admin User' ? 'Keiler' : product.createdBy)}>
                                                        {product.createdBy === 'Admin User' ? 'Keiler' : (userMap[product.createdBy]?.name || product.createdByName || product.createdBy || '-')}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-2 py-2">
                                                <div className="flex items-center justify-center">
                                                    <ProductActionsDropdown
                                                        permissions={permissions}
                                                        onHistory={() => handleViewHistory(product)}
                                                        onUpdateStock={() => handleOpenStockUpdateModal(product)}
                                                        onEdit={() => handleOpenProductModal(product)}
                                                        onDelete={() => handleOpenDeleteModal(product)}
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
                {/* Pagination controls */}
                {(useServerSearch ? serverSearchTotal : filteredProductsLocal.length) > 0 && (
                    <div className="p-4 flex justify-between items-center border-t border-border">
                        <p className="text-sm text-muted">
                            Mostrando {((currentPage - 1) * itemsPerPage) + 1} a {Math.min(currentPage * itemsPerPage, useServerSearch ? serverSearchTotal : filteredProductsLocal.length)} de {useServerSearch ? serverSearchTotal : filteredProductsLocal.length} produtos
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="p-2 rounded-xl hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronLeftIcon className="h-5 w-5" />
                            </button>
                            <span className="text-sm font-medium text-secondary px-2">
                                {currentPage} de {totalPages}
                            </span>
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="p-2 rounded-xl hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <ChevronRightIcon className="h-5 w-5" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    const renderComprasTab = () => {
        const periodButtonClasses = (period: string) => `px-3 py-1 rounded-xl text-sm font-medium transition-colors ${activePeriod === period ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`;

        return (
            <div className="space-y-6">
                {/* BLOCO SUPERIOR ÚNICO - CONTROLE */}
                <div className="bg-surface p-6 rounded-3xl border border-border shadow-sm flex flex-col gap-6">

                    {/* LINHA 1: Ações e Período */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        {permissions?.canCreatePurchase && (
                            <button
                                onClick={() => setIsNewPurchaseModalOpen(true)}
                                className="h-10 px-4 bg-gray-800 text-white rounded-xl font-bold flex items-center gap-2 text-[11px] hover:bg-gray-700 transition-all active:scale-95 shadow-sm uppercase tracking-wider h-10"
                            >
                                <PlusIcon className="h-5 w-5" /> Nova compra
                            </button>
                        )}

                        <div className="flex flex-col sm:flex-row items-end gap-3 w-full md:w-auto">
                            <div className="flex items-end gap-3">
                                <CustomDatePicker
                                    label="Data Início"
                                    value={startDate}
                                    onChange={setStartDate}
                                    max={toDateValue()}
                                    className="w-full sm:w-auto"
                                />
                                <CustomDatePicker
                                    label="Data Fim"
                                    value={endDate}
                                    onChange={setEndDate}
                                    max={toDateValue()}
                                    className="w-full sm:w-auto"
                                />
                            </div>

                            <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200 h-10 mb-[1px]">
                                <button onClick={() => handlePeriodChange('hoje')} className={periodButtonClasses('hoje')}>Hoje</button>
                                <button onClick={() => handlePeriodChange('semana')} className={periodButtonClasses('semana')}>Semana</button>
                                <button onClick={() => handlePeriodChange('mes')} className={periodButtonClasses('mes')}>Mês</button>
                            </div>
                        </div>
                    </div>

                    {permissions?.canViewPurchaseKPIs && <hr className="border-gray-100" />}

                    {/* LINHA 2: KPIs e Filtros compactados */}
                    <div className="flex flex-col xl:flex-row justify-between items-end gap-6">
                        {/* KPIs - Esquerda */}
                        {permissions?.canViewPurchaseKPIs && (
                            <div className="flex gap-8 shrink-0">
                                <div>
                                    <p className="text-sm text-gray-500 font-medium mb-1">Qtd de compras do período</p>
                                    <div className="flex items-center gap-2">
                                        <ShoppingCartIcon className="h-5 w-5 text-gray-400" />
                                        <span className="text-2xl font-bold text-gray-800">{comprasKpi.count}</span>
                                    </div>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500 font-medium mb-1">Total de compras do período</p>
                                    <div className="flex items-center gap-2">
                                        <CurrencyDollarIcon className="h-5 w-5 text-gray-400" />
                                        <span className="text-2xl font-bold text-gray-800">{formatCurrency(comprasKpi.total)}</span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Filtros - Direita */}
                        <div className="flex flex-col lg:flex-row items-end gap-3 w-full xl:w-auto xl:flex-1 justify-end">
                            <div className="flex-1 lg:flex-none lg:w-48">
                                <label className="block text-xs font-medium text-muted mb-1 ml-1 text-center sm:text-left">Status</label>
                                <select
                                    value={statusFilter}
                                    onChange={e => setStatusFilter(e.target.value)}
                                    className="w-full h-10 px-4 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all text-gray-600 font-medium shadow-sm hover:border-gray-300"
                                >
                                    <option value="Todos">Todos</option>
                                    <option value="Não lançada">Não lançada</option>
                                    <option value="Lançado">Lançado</option>
                                    <option value="Lançada e Paga">Lançada e Paga</option>
                                    <option value="Cancelada">Cancelada</option>
                                </select>
                            </div>

                            <div className="relative w-full xl:max-w-2xl flex-[2_2_250px]">
                                <label className="block text-xs font-medium text-muted mb-1 ml-1">Buscar compra</label>
                                <div className="relative">
                                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                                    <input
                                        type="text"
                                        placeholder="ID, Fornecedor ou Localizador..."
                                        value={purchaseSearchTerm}
                                        onChange={e => setPurchaseSearchTerm(e.target.value)}
                                        className="w-full pl-9 pr-9 h-10 border border-gray-200 rounded-xl text-sm bg-white focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 transition-all text-gray-700 font-medium shadow-sm hover:border-gray-300"
                                    />
                                    {purchaseSearchTerm && (<button onClick={() => setPurchaseSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 transition-colors" aria-label="Limpar busca"><XCircleIcon className="h-5 w-5" /></button>)}
                                </div>
                            </div>

                            <div className="flex-1 lg:flex-none min-w-[110px]">
                                <label className="block text-xs font-medium text-muted mb-1 ml-1">Por página</label>
                                <div className="relative">
                                    <select
                                        value={purchasesPerPage}
                                        onChange={e => { setPurchasesPerPage(Number(e.target.value) as 15 | 30 | 50); setCurrentPurchasePage(1); }}
                                        className="w-full pl-4 pr-10 h-10 border border-gray-200 rounded-xl text-sm bg-white appearance-none font-bold text-gray-600 focus:ring-2 focus:ring-gray-900/10 focus:border-gray-900 outline-none cursor-pointer shadow-sm hover:border-gray-300 transition-all"
                                    >
                                        <option value={15}>15</option>
                                        <option value={30}>30</option>
                                        <option value={50}>50</option>
                                    </select>
                                    <ChevronDownIcon className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            <div className="flex-none lg:min-w-[110px]">
                                <label className="block text-xs font-medium text-muted mb-1 opacity-0">Ordenar</label>
                                <button
                                    onClick={() => setPurchaseSortOrder(o => o === 'newest' ? 'oldest' : 'newest')}
                                    className="w-full h-10 px-4 bg-gray-100/50 text-gray-600 border border-gray-200 rounded-xl hover:bg-gray-100 hover:text-gray-900 flex items-center justify-center gap-2 text-sm font-bold shadow-sm transition-all flex-shrink-0"
                                >
                                    <ArrowsUpDownIcon className="h-4 w-4" />
                                    <span>{purchaseSortOrder === 'newest' ? 'Recente' : 'Antigo'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* BLOCO DA TABELA (Sem filtros internos) */}
                <div className="bg-surface rounded-3xl border border-border shadow-sm">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-secondary uppercase bg-gray-50">
                                <tr>
                                    <th className="px-4 py-3 font-medium">ID</th>
                                    <th className="px-4 py-3 font-medium">Data da compra</th>
                                    <th className="px-4 py-3 font-medium">Fornecedor</th>
                                    <th className="px-4 py-3 font-medium">Localizador no estoque</th>
                                    <th className="px-4 py-3 font-medium">Total da compra</th>
                                    <th className="px-4 py-3 font-medium">Estoque</th>
                                    <th className="px-4 py-3 font-medium">Financeiro</th>
                                    <th className="px-4 py-3 font-medium">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="text-primary">
                                {(() => {
                                    // Optimization: Pre-calculate product mapping for all purchases
                                    const productIdsByPurchase: Record<string, string[]> = {};
                                    products.forEach(prod => {
                                        if (prod.purchaseOrderId) {
                                            if (!productIdsByPurchase[prod.purchaseOrderId]) {
                                                productIdsByPurchase[prod.purchaseOrderId] = [];
                                            }
                                            productIdsByPurchase[prod.purchaseOrderId].push(prod.id);
                                        }
                                    });

                                    return paginatedPurchases.map(p => {
                                        const isLaunched = p.stockStatus === 'Lançado' || p.stockStatus === 'Parcialmente Lançado';
                                        const productIdsFromPurchase = productIdsByPurchase[p.id] || [];
                                        const hasSoldProducts = productIdsFromPurchase.some(pid => soldProductIds.has(pid) && products.find(prod => prod.id === pid)?.stock === 0);
                                        const disabledReason = 'Não é possível alterar pois contém produtos já vendidos.';
                                        return (
                                            <tr key={p.id} className={`border-t border-border hover:bg-surface-secondary ${p.status === 'Cancelada' ? 'opacity-60 bg-gray-50' : ''}`}>
                                                <td className="px-4 py-3 font-semibold flex items-center gap-2">
                                                    #{p.displayId}
                                                    {p.status === 'Cancelada' && <StatusTag text="Cancelada" type="danger" />}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="font-medium text-primary">{new Date(p.purchaseDate).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div>
                                                    <div className="text-xs text-muted">por {p.createdBy}</div>
                                                </td>
                                                <td className="px-4 py-3">{p.supplierName}</td>
                                                <td className="px-4 py-3">
                                                    <button
                                                        onClick={() => handleCopyLocatorId(p.locatorId)}
                                                        className="text-blue-500 hover:text-blue-700 hover:underline font-bold"
                                                        title="Copiar Localizador"
                                                    >
                                                        {p.locatorId}
                                                    </button>
                                                </td>
                                                <td className="px-4 py-3 font-semibold">{formatCurrency(p.total)}</td>
                                                <td className="px-4 py-3"><StatusTag text={p.stockStatus} type={getStockStatusType(p.stockStatus)} /></td>
                                                <td className="px-4 py-3"><StatusTag text={p.financialStatus} type={getFinancialStatusType(p.financialStatus)} /></td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2.5">
                                                        <button
                                                            onClick={() => handlePrintPurchaseLabels(p)}
                                                            title="Imprimir etiquetas desta compra"
                                                            disabled={p.status === 'Cancelada'}
                                                            className={`transition-colors ${p.status === 'Cancelada' ? 'cursor-not-allowed opacity-50' : ''}`}
                                                        >
                                                            <PrinterIcon className={`h-5 w-5 ${p.status === 'Cancelada' ? 'text-gray-300' : 'text-gray-500 hover:text-gray-700'}`} />
                                                        </button>
                                                        <button onClick={() => setPurchaseToView(p)} title="Visualizar"><EyeIcon className="h-5 w-5 text-blue-500 hover:text-blue-700" /></button>
                                                        {(permissions?.canLaunchPurchase && p.stockStatus === 'Lançado') ? (
                                                            <button
                                                                onClick={() => handleAttemptRevert(p)}
                                                                title="Reverter Compra"
                                                            >
                                                                <ArrowUturnLeftIcon className="h-5 w-5 text-yellow-500 hover:text-yellow-700" />
                                                            </button>
                                                        ) : (permissions?.canEditPurchase && p.stockStatus !== 'Lançado' &&
                                                            <button onClick={() => handleOpenEditPurchaseModal(p)} title="Editar"><EditIcon className="h-5 w-5 text-orange-400 hover:text-orange-600" /></button>
                                                        )}
                                                        {permissions?.canEditPurchase && <button onClick={() => setPurchaseToUpdateFinance(p)} title="Alterar Status Financeiro"><BanknotesIcon className={`h-5 w-5 ${p.financialStatus === 'Pago' ? 'text-green-600' : 'text-gray-400 hover:text-green-600'}`} /></button>}
                                                        {permissions?.canLaunchPurchase && (
                                                            <button onClick={() => setStockInPurchase(p)} title="Lançar no Estoque" disabled={p.stockStatus === 'Lançado'}>
                                                                {p.stockStatus === 'Parcialmente Lançado' ? (
                                                                    <div className="bg-indigo-500 text-white rounded-full p-0.5">
                                                                        <DocumentArrowUpIcon className="h-5 w-5" />
                                                                    </div>
                                                                ) : (
                                                                    <DocumentArrowUpIcon className={`h-5 w-5 ${p.stockStatus === 'Lançado' ? 'text-gray-300' : 'text-indigo-500 hover:text-indigo-700'}`} />
                                                                )}
                                                            </button>
                                                        )}
                                                        {permissions?.canDeletePurchase && p.status !== 'Cancelada' && (
                                                            <button
                                                                onClick={() => setPurchaseToDelete(p)}
                                                                title={isLaunched || hasSoldProducts ? "Cancelar Compra" : "Excluir Compra"}
                                                            >
                                                                <XCircleIcon className={`h-5 w-5 ${isLaunched ? 'text-gray-400' : 'text-red-500'} hover:text-red-700`} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                })()}
                            </tbody>
                        </table>
                    </div>

                    <div className="p-4 flex justify-between items-center text-sm border-t border-gray-100">
                        <p className="font-semibold text-secondary">Exibindo {paginatedPurchases.length} de {filteredPurchases.length} compras</p>
                        <div className="flex items-center gap-2 text-secondary">
                            <button
                                onClick={() => setCurrentPurchasePage(p => Math.max(1, p - 1))}
                                disabled={currentPurchasePage === 1}
                                className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronLeftIcon className="h-5 w-5" />
                            </button>
                            <span className="font-bold text-gray-700 min-w-[60px] text-center">
                                {currentPurchasePage} de {totalPurchasePages || 1}
                            </span>
                            <button
                                onClick={() => setCurrentPurchasePage(p => Math.min(totalPurchasePages, p + 1))}
                                disabled={currentPurchasePage === totalPurchasePages || totalPurchasePages <= 1}
                                className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            >
                                <ChevronRightIcon className="h-5 w-5" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }


    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-primary">Estoque e Compras</h1>

            <div className="flex items-center justify-between gap-4">
                <div className="inline-flex items-center gap-1 bg-gray-100 p-1.5 rounded-2xl border border-gray-200 shadow-sm">
                    {availableTabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`px-8 py-3 rounded-xl text-[13px] font-black uppercase tracking-widest whitespace-nowrap transition-all duration-300 ${activeTab === tab.id ? 'bg-gray-800 text-white shadow-lg shadow-gray-900/10' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-200/50'}`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        onClick={() => window.open('#/conferencia-estoque?full=true', '_blank')}
                        className="h-12 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-black flex items-center gap-2.5 shadow-lg shadow-emerald-600/20 uppercase tracking-widest transition-all active:scale-95 border border-emerald-500/30 whitespace-nowrap"
                        title="Abrir ferramenta de conferência de estoque geral em nova aba"
                    >
                        <SuccessIcon className="h-5 w-5 text-white" /> Conferência
                    </button>

                    <button
                        onClick={() => setIsPriceListModalOpen(true)}
                        className="h-12 px-6 bg-gradient-to-br from-[#9c89ff] to-[#7B61FF] text-white rounded-2xl hover:opacity-95 text-xs font-black flex items-center gap-3 shadow-lg shadow-indigo-500/20 uppercase tracking-widest transition-all active:scale-95 border border-white/20 whitespace-nowrap"
                    >
                        <DocumentTextIcon className="h-6 w-6" /> Gerar Relatório
                    </button>
                </div>
            </div>

            {(loading || authLoading) ? (
                <div className="flex flex-col justify-center items-center py-20 gap-4">
                    <SpinnerIcon className="h-10 w-10 animate-spin text-primary" />
                    <p className="text-muted text-sm animate-pulse font-medium">Carregando dados do sistema...</p>
                </div>
            ) : (
                <>
                    {activeTab === 'estoque' && renderEstoqueTab()}
                    {activeTab === 'compras' && renderComprasTab()}
                    {availableTabs.length === 0 && !authLoading && user && (
                        <div className="bg-surface rounded-xl border border-border p-12 text-center animate-fade-in">
                            <ArchiveBoxIcon className="h-12 w-12 text-muted mx-auto mb-4 opacity-20" />
                            <h3 className="text-lg font-bold text-primary mb-1">Acesso Restrito</h3>
                            <p className="text-sm text-muted max-w-xs mx-auto">Sua conta ({user.email}) não possui permissão para visualizar o estoque ou as compras.</p>
                        </div>
                    )}
                    {availableTabs.length === 0 && !authLoading && !user && (
                        <div className="p-12 text-center">
                            <p className="text-muted">Por favor, faça login para acessar.</p>
                        </div>
                    )}
                </>
            )}

            {purchaseToView && <PurchaseOrderDetailModal purchase={purchaseToView} onClose={() => setPurchaseToView(null)} associatedProducts={associatedProducts} />}
            {isDeleteModalOpen && productToDelete && <ConfirmationModal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)} onConfirm={handleDeleteConfirm} title="Confirmar Exclusão" message={`Tem certeza que deseja excluir o produto "${productToDelete.model}"? Esta ação não pode ser desfeita.`} />}
            {isHistoryModalOpen && productForHistory && <ProductHistoryModal product={productForHistory} salesHistory={productSalesHistory} customers={customers} users={users} productMap={productMap} onClose={() => setIsHistoryModalOpen(false)} />}
            {isBulkUpdateModalOpen && <BulkPriceUpdateModal 
                allProducts={Array.from(new Map([...products, ...serverSearchResults].map(p => [p.id, p])).values())} 
                suppliers={suppliers} 
                onClose={() => setIsBulkUpdateModalOpen(false)} 
                onBulkUpdate={handleBulkUpdate} 
            />}
            {isBulkLocationUpdateModalOpen && <BulkLocationUpdateModal 
                allProducts={Array.from(new Map([...products, ...serverSearchResults].map(p => [p.id, p])).values())} 
                purchases={purchases} 
                suppliers={suppliers} 
                onClose={() => setIsBulkLocationUpdateModalOpen(false)} 
                onBulkUpdate={handleBulkLocationUpdate} 
            />}
            {isUpdateStockModalOpen && productForStockUpdate && <UpdateStockModal product={productForStockUpdate} onClose={() => { setIsUpdateStockModalOpen(false); setProductForStockUpdate(null); }} onSave={handleStockUpdateSave} />}
            <Suspense fallback={<div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"><SpinnerIcon /></div>}>
                <ProductModal isOpen={isProductModalOpen} product={editingProduct} suppliers={suppliers} brands={brands} categories={categories} productModels={productModels} grades={grades} gradeValues={gradeValues} onClose={handleCloseProductModal} onSave={handleSaveProduct} customers={customers} onAddNewSupplier={handleAddNewSupplier} />
                {isPriceListModalOpen && <PriceListModal isOpen={isPriceListModalOpen} onClose={() => setIsPriceListModalOpen(false)} products={products} hideSummary={true} />}
                {isStockComparisonModalOpen && <StockComparisonModal products={products} locations={storageLocations} onClose={() => setIsStockComparisonModalOpen(false)} />}
                {isLabelGeneratorModalOpen && <LabelGeneratorModal isOpen={isLabelGeneratorModalOpen} onClose={() => { setIsLabelGeneratorModalOpen(false); setLabelGeneratorPreSelected([]); }} availableProducts={products} purchases={purchases} preSelectedProducts={labelGeneratorPreSelected} />}
                {isStockMovementModalOpen && <StockMovementModal isOpen={isStockMovementModalOpen} onClose={() => setIsStockMovementModalOpen(false)} products={products} users={users} currentUserId={user?.id} currentUserName={user?.name} onMovementCreated={() => fetchData(true)} showToast={showToast} />}
                {isNewPurchaseModalOpen && <PurchaseOrderModal suppliers={suppliers} customers={customers} products={products} onClose={handleCloseNewPurchaseModal} purchaseOrderToEdit={purchaseToEdit} brands={brands} categories={categories} productModels={productModels} grades={grades} gradeValues={gradeValues} onAddNewSupplier={handleAddNewSupplier} />}
                {stockInPurchase && <StockInModal purchaseOrder={stockInPurchase} onClose={handleCloseStockInModal} allProducts={products} grades={grades} gradeValues={gradeValues} />}
            </Suspense>
            {purchaseToDelete && (() => {
                const isLaunched = purchaseToDelete.stockStatus === 'Lançado' || purchaseToDelete.stockStatus === 'Parcialmente Lançado';
                const productsFromPurchase = products.filter(prod => prod.purchaseOrderId === purchaseToDelete.id);
                const isCancelOnly = isLaunched || productsFromPurchase.some(prod => soldProductIds.has(prod.id) && prod.stock === 0);

                return (
                    <DeleteWithReasonModal
                        isOpen={!!purchaseToDelete}
                        onClose={() => setPurchaseToDelete(null)}
                        onConfirm={handleDeletePurchase}
                        title={isCancelOnly ? `Cancelar Compra #${purchaseToDelete.displayId}` : `Excluir Compra #${purchaseToDelete.displayId}`}
                        reasonLabel={isCancelOnly ? "Motivo do cancelamento*" : "Motivo da exclusão*"}
                        message={isCancelOnly
                            ? "Esta compra não pode ser excluída pois já foi lançada ou possui itens vendidos. Ela será marcada como 'Cancelada'."
                            : "Esta ação irá remover permanentemente a compra. Esta ação não pode ser desfeita."}
                    />
                );
            })()}
            {purchaseToUpdateFinance && <ConfirmationModal isOpen={!!purchaseToUpdateFinance} onClose={() => setPurchaseToUpdateFinance(null)} onConfirm={handleFinanceToggle} title="Alterar Status Financeiro" message={`Deseja marcar a compra #${purchaseToUpdateFinance.displayId} como "${purchaseToUpdateFinance.financialStatus === 'Pendente' ? 'Paga' : 'Pendente'}"?`} variant="success" />}
            {purchaseToRevert && <ConfirmationModal isOpen={!!purchaseToRevert} onClose={() => setPurchaseToRevert(null)} onConfirm={handleRevertPurchase} title={`Reverter Lançamento da Compra #${purchaseToRevert.displayId}`} message="Esta ação irá remover do estoque todos os produtos associados a esta compra e retornará o status para 'Pendente'. Deseja continuar?" variant="danger" />}

            {/* Modal de Bloqueio de Reversão / Cancelamento */}
            {revertBlockedInfo && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-[70] p-4 animate-fade-in">
                    <div className="bg-surface rounded-3xl shadow-2xl p-8 w-full max-w-5xl mx-4 max-h-[90vh] flex flex-col animate-scale-in">
                        <div className="flex items-center gap-3 mb-6 text-danger">
                            <XCircleIcon className="h-8 w-8" />
                            <h2 className="text-2xl font-black uppercase tracking-tight">Operação Bloqueada</h2>
                        </div>

                        <p className="text-muted mb-6 leading-relaxed font-medium">
                            Não é possível concluir a operação na compra <strong className="text-primary">#{revertBlockedInfo.purchase.displayId}</strong> porque alguns produtos já foram vendidos.
                            Para prosseguir, você deve primeiro cancelar ou excluir as vendas correspondentes.
                        </p>

                        <div className="flex-1 overflow-y-auto mb-6 border border-border rounded-2xl">
                            <table className="w-full text-sm text-left">
                                <thead className="text-[10px] text-muted uppercase bg-gray-50 font-black tracking-widest sticky top-0">
                                    <tr>
                                        <th className="px-4 py-3">Produto</th>
                                        <th className="px-4 py-3">Identificação</th>
                                        <th className="px-4 py-3">Condição</th>
                                        <th className="px-4 py-3">Venda Relacionada</th>
                                        <th className="px-4 py-3">Cliente</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {revertBlockedInfo.soldProducts.map((prod: any) => (
                                        <tr key={prod.id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-4 py-4">
                                                <div className="font-bold text-primary">{prod.model}</div>
                                                <div className="text-[10px] text-muted italic">{prod.brand}</div>
                                            </td>
                                            <td className="px-4 py-4 text-xs font-medium">
                                                {prod.imei1 && <div><span className="text-[9px] text-muted uppercase font-bold mr-1">IMEI:</span>{prod.imei1}</div>}
                                                {prod.serialNumber && <div><span className="text-[9px] text-muted uppercase font-bold mr-1">S/N:</span>{prod.serialNumber}</div>}
                                                {prod.barcodes?.[0] && <div><span className="text-[9px] text-muted uppercase font-bold mr-1">EAN:</span>{prod.barcodes[0]}</div>}
                                            </td>
                                            <td className="px-4 py-4">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${prod.condition === 'Novo' ? 'bg-green-100 text-green-700' :
                                                    prod.condition === 'Reservado' ? 'bg-yellow-100 text-yellow-700' :
                                                        'bg-blue-100 text-blue-700'
                                                    }`}>
                                                    {prod.condition}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4">
                                                <span className="bg-primary/10 text-primary px-3 py-1 rounded-lg font-black text-xs">
                                                    #{prod.saleId}
                                                </span>
                                            </td>
                                            <td className="px-4 py-4 font-bold text-gray-700 text-xs">
                                                {prod.customerName}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex justify-end gap-3 pt-4 border-t border-border">
                            <button
                                onClick={() => setRevertBlockedInfo(null)}
                                className="px-8 py-3 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-all uppercase tracking-widest text-xs"
                            >
                                Entendi
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Animation Overlays */}
            {purchaseAnimation && (
                <div key={purchaseAnimation} className="fixed inset-0 z-[200] pointer-events-none flex items-center justify-center">
                    <div className="flex flex-col items-center justify-center text-indigo-500"
                        style={{
                            animation: 'purchase-fade-out-up 2.5s cubic-bezier(0.2, 0.8, 0.2, 1) forwards'
                        }}
                    >
                        <div className="w-24 h-24 rounded-full flex items-center justify-center mb-4 shadow-2xl bg-indigo-100 shadow-indigo-200">
                            {purchaseAnimation === 'nova_compra' ? <ShoppingCartIcon className="h-12 w-12" /> : <ArchiveBoxIcon className="h-12 w-12" />}
                        </div>
                        <span className="text-4xl md:text-5xl font-extrabold shadow-xl bg-white/90 px-6 py-3 rounded-full ring-1 ring-black/5 backdrop-blur-md whitespace-nowrap">
                            {purchaseAnimation === 'nova_compra' ? 'Compra Salva!' : 'Estoque Lançado!'}
                        </span>
                    </div>
                    <style>{`
                        @keyframes purchase-fade-out-up {
                            0% { opacity: 0; transform: translateY(80px) scale(0.6); }
                            15% { opacity: 1; transform: translateY(0) scale(1.15); }
                            30% { opacity: 1; transform: translateY(0) scale(1); }
                            70% { opacity: 1; transform: translateY(-30px) scale(1); }
                            100% { opacity: 0; transform: translateY(-150px) scale(0.8); }
                        }
                    `}</style>
                </div>
            )}

        </div>
    );
};

export default Products;
