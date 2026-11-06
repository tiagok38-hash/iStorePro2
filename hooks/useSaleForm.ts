
import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import {
    Product, Customer, User, Sale, Payment, PaymentMethodType,
    Supplier, CartItem, PaymentMethodParameter, 
    AuditActionType, AuditEntityType
} from '../types.ts';
import { useToast } from '../contexts/ToastContext.tsx';
import {
    findOrCreateSupplierFromCustomer, addSale, updateSale, addAuditLog,
    getNextSaleId, cancelSaleReservation
} from '../services/mockApi.ts';
import { useUser } from '../contexts/UserContext.tsx';
import { toDateValue, toLocalDateString, buildSaleDateTimestamp } from '../utils/dateUtils.ts';

interface UseSaleFormProps {
    customers: Customer[];
    users: User[];
    products: Product[];
    suppliers: Supplier[];
    receiptTerms: any[];
    paymentMethods: PaymentMethodParameter[];
    onAddNewCustomer: (data: any) => Promise<Customer | null>;
    onAddProduct: (data: any) => Promise<Product | null>;
    onSaleSaved: (sale: Sale) => void;
    saleToEdit?: Sale | null;
    openCashSessionId?: string | null;
    openCashSessionDisplayId?: number;
}

export const useSaleForm = ({
    customers, users, products, suppliers, receiptTerms, paymentMethods,
    onAddNewCustomer, onAddProduct, onSaleSaved, saleToEdit,
    openCashSessionId, openCashSessionDisplayId
}: UseSaleFormProps) => {
    const { showToast } = useToast();
    const { user } = useUser();
    const productSearchRef = useRef<HTMLInputElement>(null);
    const initializedRef = useRef(false);

    // Form State
    const [saleDate, setSaleDate] = useState(toDateValue());
    const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
    const [selectedSalespersonId, setSelectedSalespersonId] = useState<string>('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [productSearch, setProductSearch] = useState('');
    const [productToConfirm, setProductToConfirm] = useState<Product | null>(null);
    const [searchQuantity, setSearchQuantity] = useState(1);

    const [cardFees, setCardFees] = useState<number>(0);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [warrantyTerm, setWarrantyTerm] = useState('');
    const [observations, setObservations] = useState('');
    const [internalObservations, setInternalObservations] = useState('');

    const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
    const [isTradeInProductModalOpen, setIsTradeInProductModalOpen] = useState(false);
    const [productForTradeIn, setProductForTradeIn] = useState<Partial<Product> | null>(null);
    const [pendingTradeInProduct, setPendingTradeInProduct] = useState<Product | null>(null);
    const [localSuppliers, setLocalSuppliers] = useState<Supplier[]>(suppliers);
    const [isSaving, setIsSaving] = useState(false);
    const [isCardPaymentModalOpen, setIsCardPaymentModalOpen] = useState(false);
    const [cardTransactionType, setCardTransactionType] = useState<'credit' | 'debit'>('credit');
    const [cardMethodId, setCardMethodId] = useState<string>('');
    const [selectedPriceType, setSelectedPriceType] = useState<'sale' | 'cost' | 'wholesale'>('sale');
    const [reservedId, setReservedId] = useState<string | null>(null);
    const [editReason, setEditReason] = useState('');
    const [isEditReasonModalOpen, setIsEditReasonModalOpen] = useState(false);
    const [pendingTargetStatus, setPendingTargetStatus] = useState<'Finalizada' | 'Pendente'>('Finalizada');

    const [paymentInput, setPaymentInput] = useState<{
        method: PaymentMethodType | 'Cartão',
        amount: number,
        cardType?: 'Crédito' | 'Débito',
        internalNote?: string,
        pixVariation?: string,
    } | null>(null);

    const resetState = useCallback(() => {
        setSaleDate(toDateValue());
        setSelectedCustomerId(localStorage.getItem('pos_default_customer_id') || null);
        setSelectedSalespersonId(user?.id || '');
        setCart([]);
        setProductSearch('');
        setProductToConfirm(null);
        setSearchQuantity(1);
        setCardFees(0);
        setPayments([]);
        setWarrantyTerm(''); // Reset to empty - user must select
        setObservations('');
        setInternalObservations('');
        setPaymentInput(null);
        setProductForTradeIn(null);
        setPendingTradeInProduct(null);
        setSelectedPriceType('sale');
        setReservedId(null);
        setEditReason('');
        setIsEditReasonModalOpen(false);
        setPendingTargetStatus('Finalizada');
    }, []);

    useEffect(() => {
        if (!initializedRef.current) {
            if (saleToEdit) {
                setSaleDate(toLocalDateString(saleToEdit.date));
                setSelectedCustomerId(saleToEdit.customerId);
                setSelectedSalespersonId(saleToEdit.salespersonId);
                const reconstructedCart = saleToEdit.items.map(item => {
                    const product = products.find(p => p.id === item.productId);
                    // Preserve snapshot fields from the saved item (costPrice, imei, etc.)
                    // Fall back to current product data for display fields only
                    const base = product ? { ...product } : {
                        id: item.productId,
                        model: (item as any).productName || (item as any).model || 'Produto Removido',
                        name: (item as any).productName || (item as any).model || '',
                        stock: 0,
                        price: item.unitPrice,
                    };
                    return {
                        ...base,
                        quantity: item.quantity,
                        salePrice: item.unitPrice,
                        discountType: (item as any).discountType || 'R$',
                        discountValue: (item as any).discountValue || 0,
                        priceType: (item as any).priceType || 'sale',
                        // Snapshot fields — always from the saved item
                        costPrice: (item as any).costPrice ?? (product?.costPrice ?? 0),
                        additionalCostPrice: (item as any).additionalCostPrice ?? (product?.additionalCostPrice ?? 0),
                        imei1: (item as any).imei1 || product?.imei1 || '',
                        imei2: (item as any).imei2 || product?.imei2 || '',
                        serialNumber: (item as any).serialNumber || product?.serialNumber || '',
                        barcode: (item as any).barcode || (product as any)?.barcode || '',
                        sku: (item as any).sku || product?.sku || '',
                        description: (item as any).description || (product as any)?.description || '',
                        color: (item as any).color || product?.color || '',
                        storage: (item as any).storage ?? product?.storage ?? null,
                        condition: (item as any).condition || product?.condition || '',
                        batteryHealth: (item as any).batteryHealth ?? product?.batteryHealth ?? null,
                        warranty: (item as any).warranty || product?.warranty || '',
                        observations: (item as any).observations || product?.observations || '',
                    } as unknown as CartItem;
                }).filter((item): item is CartItem => item !== null);
                setCart(reconstructedCart as CartItem[]);
                setPayments(saleToEdit.payments.map(p => ({ ...p })));
                setWarrantyTerm(saleToEdit.warrantyTerm || '');
                setObservations(saleToEdit.observations || '');
                setInternalObservations(saleToEdit.internalObservations || '');
            } else {
                resetState();
                // Fetch next ID and reserve it
                getNextSaleId(user?.id).then(setReservedId).catch(err => console.error("Error reserving ID:", err));
            }
            initializedRef.current = true;
        }
    }, [saleToEdit, resetState, products, user?.id]);

    const handleCancelReservation = useCallback(async () => {
        if (reservedId && !saleToEdit) {
            await cancelSaleReservation(reservedId);
            setReservedId(null);
        }
    }, [reservedId, saleToEdit]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (reservedId && !saleToEdit) {
                cancelSaleReservation(reservedId);
            }
        };
    }, [reservedId, saleToEdit]);

    useEffect(() => { setLocalSuppliers(suppliers); }, [suppliers]);

    const subtotal = useMemo(() => cart.reduce((total, item) => total + (item.salePrice || 0) * (item.quantity || 0), 0), [cart]);

    const totalItemDiscounts = useMemo(() => cart.reduce((total, item) => {
        const disc = item.discountType === 'R$' ? item.discountValue : ((item.salePrice || 0) * (item.quantity || 0)) * (item.discountValue / 100);
        return total + disc;
    }, 0), [cart]);

    // Total excludes card fees (they are external to the product value)
    const total = useMemo(() => subtotal - totalItemDiscounts, [subtotal, totalItemDiscounts]);
    const totalPaid = useMemo(() => payments.reduce((sum, p) => sum + p.value, 0), [payments]);
    const balance = useMemo(() => total - totalPaid, [total, totalPaid]);

    const handleAddToCart = useCallback((product: Product, priceType: 'sale' | 'cost' | 'wholesale' = 'sale') => {
        const isUnique = !!(product.serialNumber || product.imei1 || product.imei2);
        const existingItem = cart.find(item => item.id === product.id);
        if (isUnique && existingItem) { showToast('Este produto é único e já está no carrinho.', 'warning'); return; }
        setSelectedPriceType(priceType);
        const isNotNewOrCpo = product.condition && !['novo', 'cpo'].includes(product.condition.trim().toLowerCase());
        setProductToConfirm({
            ...product,
            batteryHealth: (product.batteryHealth !== undefined && product.batteryHealth !== null && Number(product.batteryHealth) > 0)
                ? Number(product.batteryHealth)
                : (isNotNewOrCpo ? 100 : product.batteryHealth),
        });
    }, [cart, showToast]);

    const confirmAddToCart = useCallback(() => {
        if (!productToConfirm) return;
        const product = productToConfirm;
        const isUnique = !!(product.serialNumber || product.imei1 || product.imei2);
        const existingItem = cart.find(item => item.id === product.id);

        const quantityToAdd = isUnique ? 1 : searchQuantity;
        if (quantityToAdd <= 0) return;
        const totalQuantity = (existingItem?.quantity || 0) + quantityToAdd;
        if (totalQuantity > product.stock) { showToast('Quantidade insuficiente em estoque.', 'warning'); return; }

        if (existingItem) {
            let finalPrice = product.price;
            if (selectedPriceType === 'cost') finalPrice = (product.costPrice || 0) + (product.additionalCostPrice || 0) || product.price;
            else if (selectedPriceType === 'wholesale') finalPrice = product.wholesalePrice || product.price;

            setCart(cart.map(item => item.id === product.id ? {
                ...item,
                quantity: totalQuantity,
                salePrice: finalPrice,
                priceType: selectedPriceType
            } : item));
        } else {
            let finalPrice = product.price;
            if (selectedPriceType === 'cost') finalPrice = (product.costPrice || 0) + (product.additionalCostPrice || 0) || product.price;
            else if (selectedPriceType === 'wholesale') finalPrice = product.wholesalePrice || product.price;

            setCart([...cart, {
                ...product,
                quantity: quantityToAdd,
                salePrice: finalPrice,
                discountType: 'R$',
                discountValue: 0,
                priceType: selectedPriceType
            }]);
        }
        setProductToConfirm(null);
        setProductSearch('');
        setSearchQuantity(1);
    }, [productToConfirm, searchQuantity, cart, showToast, selectedPriceType]);

    const handleRemoveFromCart = useCallback((productId: string) => {
        const itemToRemove = cart.find(item => item.id === productId);
        if (itemToRemove && saleToEdit && (saleToEdit.status === 'Finalizada' || saleToEdit.status === 'Editada')) {
            showToast(`O produto "${itemToRemove.model}" foi removido e será devolvido ao estoque ao salvar a venda.`, 'warning');
        }
        setCart(prev => prev.filter(item => item.id !== productId));
        setPayments([]); // Clear payments when an item is removed
    }, [cart, saleToEdit, showToast]);

    const handleCartItemUpdate = useCallback((productId: string, field: keyof CartItem, value: any) => {
        setCart(currentCart => {
            return currentCart.map(item => {
                if (item.id === productId) {
                    if (field === 'quantity') {
                        const newQty = parseInt(value, 10);
                        if (isNaN(newQty) || newQty < 1) return item;

                        // Check uniqueness inside the update to ensure safety, though UI handles it too
                        if (item.serialNumber || item.imei1 || item.imei2) return item;

                        if (newQty > item.stock) {
                            showToast(`Estoque insuficiente. Máximo disponível: ${item.stock}`, 'warning');
                            return { ...item, quantity: item.stock };
                        }
                        return { ...item, quantity: newQty };
                    }
                    return { ...item, [field]: value };
                }
                return item;
            });
        });
    }, [showToast]);

    const handleOpenTradeInModal = useCallback(async () => {
        if (!selectedCustomerId) {
            showToast("Selecione um cliente primeiro.", "warning");
            return;
        }
        const customer = customers.find(c => c.id === selectedCustomerId);
        if (!customer) {
            showToast("Cliente não encontrado.", "error");
            return;
        }
        try {
            const supplier = await findOrCreateSupplierFromCustomer(customer);
            setLocalSuppliers(prev => {
                if (!prev.some(s => s.id === supplier.id)) return [...prev, supplier];
                return prev;
            });
            setProductForTradeIn({ origin: 'Troca', supplierId: supplier.id });
            setIsTradeInProductModalOpen(true);
        } catch (error: any) {
            console.error('[useSaleForm] Error in handleOpenTradeInModal:', error);

            // Fallback: Always try to open modal with temporary supplier if API fails
            // This ensures the user is not blocked from adding a trade-in item
            console.warn('[useSaleForm] Using fallback temporary supplier due to error.');

            const fallbackSupplier = {
                id: `temp-supplier-${customer.id}`,
                name: customer.name,
                email: customer.email,
                phone: customer.phone,
                linkedCustomerId: customer.id
            };

            setLocalSuppliers(prev => {
                if (!prev.some(s => s.id === fallbackSupplier.id)) return [...prev, fallbackSupplier as any];
                return prev;
            });

            setProductForTradeIn({ origin: 'Troca', supplierId: fallbackSupplier.id });
            setIsTradeInProductModalOpen(true);

            if (error?.name !== 'AbortError' && !error?.message?.includes('aborted')) {
                showToast("Aviso: executando em modo offline para o fornecedor.", "info");
            }
        }
    }, [selectedCustomerId, customers, showToast]);




    const handleRequestPayment = useCallback((label: string, variation?: string) => {
        const methodParam = paymentMethods.find(p => p.name === label);
        const lowerLabel = label.toLowerCase();
        const isTradeIn = lowerLabel.includes('troca') || lowerLabel.includes('entrada') || methodParam?.name === 'Aparelho na Troca';
        const isCard = methodParam?.type === 'card' || lowerLabel.includes('cartão') || lowerLabel.includes('crédito') || lowerLabel.includes('débito');

        // Trade-in can be added even if balance is zero (to create credit)
        // Other payments require a positive balance
        if (!isTradeIn && balance <= 0.01) {
            showToast('Não há saldo pendente.', 'info');
            return;
        }

        if (isTradeIn) {
            handleOpenTradeInModal();
        }
        else if (isCard) {
            if (methodParam) setCardMethodId(methodParam.id);
            setCardTransactionType(lowerLabel.includes('débito') || lowerLabel.includes('debito') ? 'debit' : 'credit');
            setIsCardPaymentModalOpen(true);
        }
        else setPaymentInput({ method: label as any, amount: parseFloat(balance.toFixed(2)), pixVariation: variation });
    }, [balance, paymentMethods, handleOpenTradeInModal, showToast]);


    const handleConfirmPayment = useCallback(() => {
        if (!paymentInput || paymentInput.amount <= 0) { setPaymentInput(null); return; }
        const method = paymentInput.method === 'Cartão' ? paymentInput.cardType! : paymentInput.method;

        // Find method definition to get type (e.g. pending)
        const methodDef = paymentMethods.find(p => p.name === paymentInput.method);

        const newPayment: Payment = {
            id: `pay-${Date.now()}`,
            method: method as PaymentMethodType,
            value: paymentInput.amount,
            type: methodDef?.type,
            internalNote: paymentInput.internalNote,
            pixVariation: paymentInput.pixVariation
        };
        setPayments(prev => [...prev, newPayment]);
        setPaymentInput(null);
    }, [paymentInput, paymentMethods]);

    const handleConfirmCardPayment = useCallback(({ payment, feeToAddToSale }: { payment: Payment; feeToAddToSale: number }) => {
        setPayments(prev => [...prev, payment]);
        setIsCardPaymentModalOpen(false);
    }, []);

    const handleRemovePayment = useCallback((paymentId: string) => {
        setPayments(prev => {
            const paymentToRemove = prev.find(p => p.id === paymentId);
            if (paymentToRemove) {
                if ((paymentToRemove.method === 'Débito' || paymentToRemove.method === 'Crédito') && paymentToRemove.fees) {
                    // Só remove do cardFees se o tipo for 'Débito' ou 'Com Juros' (onde a taxa foi somada ao total)
                    if (paymentToRemove.type === 'Débito' || paymentToRemove.type === 'Com Juros') {
                    }
                }
                if (paymentToRemove.method === 'Aparelho na Troca') {
                    setPendingTradeInProduct(null);
                    showToast('Troca removida.', 'info');
                }
            }
            return prev.filter(p => p.id !== paymentId);
        });
    }, [showToast]);


    // Wrapper function for TradeInModal which has a different signature
    const handleSaveTradeInFromModal = useCallback(async ({ tradeInValue, newProductData }: { tradeInValue: number; newProductData: any }) => {


        if (!selectedCustomerId) {
            setIsTradeInProductModalOpen(false);
            return;
        }

        const salesperson = users.find(u => u.id === selectedSalespersonId);
        const fullProductPayload = {
            ...newProductData,
            origin: 'Troca',
            stock: 0, // Trade-in products start with 0 stock, only added when sale is finalized
            selectedCustomerId,
            createdBy: selectedSalespersonId,
            createdByName: salesperson?.name,
            supplierName: suppliers.find(s => s.id === newProductData.supplierId)?.name || 'N/A'
        };

        try {
            // DEFER CREATION: Do not call onAddProduct here. 
            // Store payload to be created upon Sale Finalization.
            const tempId = `temp-trade-${Date.now()}`;

            setPendingTradeInProduct({ ...fullProductPayload, id: tempId } as Product);

            const newPayment: Payment = {
                id: `pay-trade-${Date.now()}`,
                method: 'Aparelho na Troca',
                value: tradeInValue,
                tradeInDetails: {
                    productId: tempId, // Temporary ID
                    model: fullProductPayload.model,
                    serialNumber: fullProductPayload.serialNumber,
                    imei1: fullProductPayload.imei1,
                    imei2: fullProductPayload.imei2,
                    batteryHealth: fullProductPayload.batteryHealth,
                    condition: fullProductPayload.condition,
                    newProductPayload: fullProductPayload // Store for later creation
                }
            };
            setPayments(prev => [...prev, newPayment]);
            showToast('Produto de troca agendado! Será criado ao finalizar a venda.', 'success');
        } catch (error: any) {
            showToast(error?.message || 'Erro ao criar produto de troca.', 'error');
        } finally {
            setProductForTradeIn(null);
            setIsTradeInProductModalOpen(false);
        }
    }, [selectedCustomerId, selectedSalespersonId, users, onAddProduct, showToast]);

    const handleSaveTradeInProduct = useCallback(async (productData: any) => {
        return handleSaveTradeInFromModal({
            tradeInValue: productData.costPrice || 0,
            newProductData: productData
        });
    }, [handleSaveTradeInFromModal]);


    const handleSave = useCallback(async (targetStatus: 'Finalizada' | 'Pendente' = 'Finalizada') => {
        const isPending = targetStatus === 'Pendente';
        if (!selectedCustomerId || !selectedSalespersonId || cart.length === 0) {
            showToast('Preencha os campos obrigatórios (Cliente, Vendedor, Produtos) para salvar.', 'error');
            return;
        }

        // Warranty term is required for both finalized and pending sales
        if (!warrantyTerm) {
            showToast('Selecione um comprovante de venda (Garantia) para continuar.', 'error');
            return;
        }

        if (!isPending && balance > 0.01) {
            showToast('Liquide o saldo para finalizar a venda.', 'error');
            return;
        }

        // If editing a finalized/edited sale, require editReason
        if (saleToEdit && (saleToEdit.status === 'Finalizada' || saleToEdit.status === 'Editada') && !isPending) {
            if (!editReason.trim()) {
                setPendingTargetStatus(targetStatus);
                setIsEditReasonModalOpen(true);
                return;
            }
        }

        const customer = customers.find(c => c.id === selectedCustomerId);
        const salespersonUser = users.find(u => u.id === selectedSalespersonId);
        const baseSaleData = {
            customerId: selectedCustomerId,
            customerName: customer?.name || 'Cliente Desconhecido',
            salespersonId: selectedSalespersonId,
            salespersonName: salespersonUser?.name || 'Vendedor',
            items: cart.map(item => {
                const itemGross = item.salePrice * item.quantity;
                const itemDiscount = item.discountType === 'R$' ? item.discountValue : itemGross * (item.discountValue / 100);
                const matchedProduct = products.find(p => p.id === item.id);
                const resolvedCondition = item.condition || matchedProduct?.condition || '';
                const isNotNewOrCpo = resolvedCondition && !['novo', 'cpo'].includes(resolvedCondition.trim().toLowerCase());
                const rawBat = (item.batteryHealth !== undefined && item.batteryHealth !== null && String(item.batteryHealth) !== '' && Number(item.batteryHealth) > 0)
                    ? Number(item.batteryHealth)
                    : (matchedProduct?.batteryHealth !== undefined && matchedProduct?.batteryHealth !== null && Number(matchedProduct.batteryHealth) > 0
                        ? Number(matchedProduct.batteryHealth)
                        : (isNotNewOrCpo ? 100 : null));
                return {
                    productId: item.id,
                    quantity: item.quantity,
                    unitPrice: item.salePrice,
                    costPrice: item.costPrice || 0,
                    additionalCostPrice: item.additionalCostPrice || 0,
                    productName: item.model || item.name || '',
                    model: item.model || '',
                    priceType: item.priceType,
                    discountType: item.discountType,
                    discountValue: item.discountValue,
                    netTotal: itemGross - itemDiscount,
                    // Snapshot completo do produto (SaaS Premium)
                    imei1: item.imei1 || '',
                    imei2: item.imei2 || '',
                    serialNumber: item.serialNumber || '',
                    barcode: (item as any).barcode || (item.barcodes && item.barcodes[0]) || '',
                    sku: item.sku || matchedProduct?.sku || '',
                    description: (item as any).description || '',
                    color: item.color || matchedProduct?.color || '',
                    storage: item.storage ?? matchedProduct?.storage ?? null,
                    condition: resolvedCondition,
                    batteryHealth: rawBat,
                    warranty: item.warranty || matchedProduct?.warranty || '',
                    observations: item.observations || matchedProduct?.observations || '',
                };
            }),
            subtotal, total, payments,
            // Preserva timestamp original em edições sem alteração de dia, ou calcula UTC exato para novas/retroativas
            date: buildSaleDateTimestamp({
                selectedDate: saleDate,
                originalDate: saleToEdit?.date,
                isEdit: !!saleToEdit,
            }),
            posTerminal: saleToEdit?.posTerminal || 'Caixa 1',
            status: isPending ? 'Pendente' : (saleToEdit ? 'Editada' : 'Finalizada'),
            origin: saleToEdit?.origin || (openCashSessionId ? 'PDV' : 'Balcão'), warrantyTerm, observations, internalObservations,
            cashSessionId: saleToEdit?.cashSessionId || openCashSessionId || undefined,
            cashSessionDisplayId: saleToEdit?.cashSessionDisplayId || openCashSessionDisplayId || undefined,
            id: saleToEdit?.id || reservedId || undefined,
            editReason: editReason.trim() || undefined,
        };

        setIsSaving(true);
        try {
            // PROCESS DEFERRED TRADE-INS
            // Filter payments that have newProductPayload
            const processedPayments = await Promise.all(payments.map(async (p) => {
                if (p.method === 'Aparelho na Troca' && p.tradeInDetails?.newProductPayload) {
                    try {
                        const created = await onAddProduct(p.tradeInDetails.newProductPayload);
                        if (created && created.id) {
                            // Update payment with real ID and remove payload to avoid cluttering DB
                            const { newProductPayload, ...restDetails } = p.tradeInDetails;
                            const updatedPayment = {
                                ...p,
                                tradeInDetails: {
                                    ...restDetails,
                                    productId: created.id
                                }
                            };
                            return updatedPayment;
                        } else {
                            console.error('[useSaleForm] onAddProduct succeeded but returned product without id!', created);
                            throw new Error('Falha ao criar UUID do produto de troca.');
                        }
                    } catch (err) {
                        console.error('Error creating deferred trade-in product:', err);
                        throw new Error(`Erro ao criar produto de troca: ${p.tradeInDetails.model}`);
                    }
                }
                return p;
            }));

            // Update baseSaleData with processed payments forcefully
            baseSaleData.payments = processedPayments.map(p => ({ ...p }));

            let savedSale: Sale;
            if (saleToEdit) {
                savedSale = await updateSale(
                    { ...saleToEdit, ...baseSaleData, status: baseSaleData.status as any, oldStatus: saleToEdit.status },
                    user?.id,
                    user?.name
                );
            } else {
                savedSale = await addSale(baseSaleData as any, user?.id, user?.name);
            }

            if (savedSale) {
                const salesperson = users.find(u => u.id === selectedSalespersonId);
                // Log trade-in products linked to this sale
                for (const p of savedSale.payments) {
                    if (p.method === 'Aparelho na Troca' && p.tradeInDetails?.productId) {
                        await addAuditLog(
                            AuditActionType.STOCK_LAUNCH,
                            AuditEntityType.PRODUCT,
                            p.tradeInDetails.productId,
                            `Produto vinculado à venda de origem #${savedSale.id}. Usuário resp.: ${user?.name || salesperson?.name || 'Sistema'}`,
                            user?.id || salesperson?.id || 'system',
                            user?.name || salesperson?.name || 'Sistema'
                        );
                    }
                }
            }

            // Show success notification with appropriate color based on status
            if (savedSale.status === 'Pendente') {
                showToast(`Venda #${savedSale.id} salva como pendente.`, 'warning');
            } else if (savedSale.status === 'Editada') {
                showToast(`Venda #${savedSale.id} atualizada com sucesso!`, 'success');
            } else {
                showToast(`Venda #${savedSale.id} finalizada com sucesso!`, 'success');
            }

            setReservedId(null);
            onSaleSaved(savedSale);

        } catch (error: any) {
            console.error('useSaleForm: Error in handleSave:', error);
            showToast(error.message || 'Erro ao salvar a venda.', 'error');
        } finally {
            setIsSaving(false);
        }
    }, [
        saleDate, selectedCustomerId, selectedSalespersonId, cart, balance, subtotal,
        totalItemDiscounts, total, payments, saleToEdit,
        warrantyTerm, observations, internalObservations, openCashSessionId,
        openCashSessionDisplayId, pendingTradeInProduct, users, customers, onSaleSaved,
        onAddProduct, showToast, editReason, reservedId, user
    ]);

    return {
        state: {
            saleDate, selectedCustomerId, selectedSalespersonId, cart, productSearch,
            productToConfirm, searchQuantity,
            cardFees, payments, warrantyTerm, observations, internalObservations,
            isCustomerModalOpen, isTradeInProductModalOpen, productForTradeIn,
            pendingTradeInProduct, localSuppliers, isCardPaymentModalOpen,
            cardTransactionType, cardMethodId, paymentInput,
            subtotal, totalItemDiscounts, total, totalPaid, balance,
            isSaving, selectedPriceType, reservedId, editReason, isEditReasonModalOpen, pendingTargetStatus
        },
        actions: {
            setSaleDate, setSelectedCustomerId, setSelectedSalespersonId, setCart, setProductSearch,
            setProductToConfirm, setSearchQuantity,
            setWarrantyTerm, setObservations, setInternalObservations,
            setIsCustomerModalOpen, setIsCardPaymentModalOpen, setIsTradeInProductModalOpen, setPaymentInput, setProductForTradeIn,
            handleAddToCart, confirmAddToCart, handleRemoveFromCart, handleCartItemUpdate,
            handleOpenTradeInModal, handleRequestPayment, handleConfirmPayment,
            handleConfirmCardPayment, handleRemovePayment, handleSaveTradeInProduct, handleSaveTradeInFromModal, handleSave,
            setSelectedPriceType, handleCancelReservation, addPayment: (p: Payment) => setPayments(prev => [...prev, p]),
            setEditReason, setIsEditReasonModalOpen, setPendingTargetStatus,

            resetState
        },
        refs: { productSearchRef }
    };
};
