
export interface Branch {
    id: string;
    name: string;
    city: string;
    created_at?: string;
    updated_at?: string;
}

export interface BranchInventory {
    id: string;
    branch_id: string;
    product_id: string;
    stock: number;
    created_at?: string;
    updated_at?: string;
}


export interface PermissionSet {
    // Sidebar access & general viewing
    canAccessDashboard: boolean;
    canAccessEstoque: boolean;
    canAccessVendas: boolean;
    canAccessPOS: boolean;
    canAccessClientes: boolean;
    canAccessFornecedores: boolean;
    canAccessRelatorios: boolean;
    canAccessEmpresa: boolean;
    canAccessOrcamentos: boolean;

    // Product permissions
    canCreateProduct: boolean;
    canEditProduct: boolean;
    canDeleteProduct: boolean;

    canCompareStock: boolean;
    canAccessStockMovement: boolean;
    canGenerateLabels: boolean;
    canBulkUpdatePrices: boolean;
    canBulkUpdateLocations: boolean;

    canEditStock: boolean;

    // Purchase permissions
    canViewPurchases: boolean;
    canCreatePurchase: boolean;
    canEditPurchase: boolean;
    canDeletePurchase: boolean;
    canLaunchPurchase: boolean;
    canViewPurchaseKPIs: boolean;

    // Sales permissions
    canCreateSale: boolean;
    canCancelSale: boolean;
    canViewSalesKPIs: boolean;
    canEditSale: boolean;
    canViewAllSales: boolean;

    // POS specific permissions
    posCanCreateSale: boolean;
    posCanEditSale: boolean;
    posCanCancelSale: boolean;

    // Budget (Orcamento) specific permissions
    orcamentoCanCreate: boolean;
    orcamentoCanEdit: boolean;
    orcamentoCanDelete: boolean;
    orcamentoCanConvert: boolean;

    // Company permissions
    canManageCompanyData: boolean;
    canManageUsers: boolean;
    canManagePermissions: boolean;
    canViewAudit: boolean;
    canEditOwnProfile: boolean;
    canManageMarcasECategorias: boolean;
    canManageEmployees: boolean;

    // Banco de Horas permissions
    canManageBancoHoras: boolean;
    canCreateBancoHoras: boolean;
    canPayBancoHoras: boolean;
    // granular customer permissions
    canCreateCustomer: boolean;
    canEditCustomer: boolean;
    canViewCustomerHistory: boolean;
    canInactivateCustomer: boolean;
    canDeleteCustomer: boolean;

    // granular supplier permissions
    canCreateSupplier: boolean;
    canEditSupplier: boolean;
    canViewSupplierHistory: boolean;
    canDeleteSupplier: boolean;

    canManagePaymentMethods: boolean;
    canManageBackups: boolean;
    canManageParameters: boolean;
    canAccessFinanceiro: boolean;
    canCreateTransaction: boolean;
    canEditTransaction: boolean;
    canDeleteTransaction: boolean;
    canViewFinancialKPIs: boolean;
    canViewCrediarios: boolean;
    canSettleCrediarios: boolean;
    canPrintCrediarios: boolean;

    // Commission permissions
    canViewOwnCommission: boolean;
    canViewAllCommissions: boolean;
    canCloseCommissionPeriod: boolean;
    canMarkCommissionPaid: boolean;
    canEditProductCommissionSettings: boolean;

    // Service Order permissions
    canAccessServiceOrders: boolean;
    canCreateServiceOrder: boolean;
    canEditServiceOrder: boolean;
    canDeleteServiceOrder: boolean;
    canManageServiceOrderStatus: boolean;
    osCanAccessDashboard: boolean;
    osCanAccessCustomers: boolean;
    osCanAccessSuppliers: boolean;
    osCanCreatePurchases: boolean;
    osCanEditParts: boolean;
    osCanAccessElectronics: boolean;
    osCanChangeStock: boolean;
    osCanDeleteParts: boolean;
    osCanAccessFinance: boolean;
    osCanAccessReports: boolean;
    osCanAccessFiscal: boolean;
    osCanAccessSettings: boolean;
    canViewServiceOrderProfit: boolean;
    osCanViewStockStats: boolean;

    // CRM permissions
    canAccessCrm: boolean;
    canCreateCrmDeal: boolean;
    canEditCrmDeal: boolean;
    canDeleteCrmDeal: boolean;
    canMoveCrmDeal: boolean;
    canViewAllCrmDeals: boolean;

    // Catalog permissions
    canAccessCatalog: boolean;
    canCreateCatalogItem: boolean;
    canEditCatalogItem: boolean;
    canDeleteCatalogItem: boolean;
    canViewCatalogStats: boolean;
    canAccessComissoes: boolean;
    canViewSaleProfit: boolean;
    canEditCompletedSale: boolean;
    canCancelCompletedSale: boolean;
    canReopenCashRegister: boolean;
    isTechnicianProfile: boolean;
}

export interface PermissionProfile {
    id: string;
    name: string;
    permissions: PermissionSet;
}


export interface User {
    id: string;
    name: string;
    email: string;
    password?: string;
    permissionProfileId: string;
    phone: string;
    createdAt: string;
    avatarUrl?: string;
    active?: boolean;
    address?: Address;
    lastSessionId?: string;
}

export interface Address {
    street: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city: string;
    state: string;
    zip: string;
}

export interface BancoHoras {
    id: string;
    funcionario_id: string;
    data_trabalho: string;
    tipo: 'HOURS' | 'MINUTES';
    quantidade: number;
    valor_hora: number;
    total: number;
    status: 'PENDING' | 'PAID';
    observacao?: string;
    data_pagamento?: string;
    usuario_pagamento_id?: string;
    created_at?: string;
    updated_at?: string;

    // Virtual fields joined from users
    funcionario_nome?: string;
    usuario_pagamento_nome?: string;
}

export interface BancoHorasFuncionario {
    id: string;
    name: string;
    active: boolean;
    funcao?: string;
    data_nascimento?: string;
    cpf?: string;
    rg?: string;
    whatsapp?: string;
    endereco?: string;
    cep?: string;
    numero?: string;
    bairro?: string;
    cidade?: string;
    estado?: string;
    valor_salario?: number;
    valor_hora?: number;
    bonus_salarial?: number;
    data_admissao?: string;
    created_at?: string;
    updated_at?: string;
}

export interface TradeInEntry {
    id: string;
    productId: string;
    date: string;
    value: number;
    model: string;
    serialNumber?: string;
    imei1?: string;
    imei2?: string;
    batteryHealth?: number;
    saleId: string;
    salespersonName: string;
}

export interface Customer {
    id: string;
    name: string;
    email: string;
    phone: string;
    contact2?: string;
    address: Address;
    createdAt: string;
    avatarUrl?: string;
    cpf?: string;
    rg?: string;
    birthDate?: string;
    isBlocked?: boolean;
    customTag?: string;
    tradeInHistory?: TradeInEntry[];
    instagram?: string;
    active?: boolean;
    credit_limit?: number;
    credit_used?: number;
    allow_credit?: boolean;
}

export type ElectronicType = 'Produtos Apple' | 'Smartphone' | 'Tablets' | 'Computadores' | 'Notebooks' | 'Caixas de Som' | 'Outros';

export interface CustomerDevice {
    id: string;
    customerId?: string;
    brand: string;
    category: string;
    model: string;
    imei?: string;
    imei2?: string;
    serialNumber?: string;
    ean?: string;
    type: ElectronicType;
    rawModel?: string;
    storage?: string;
    color: string;
    soldInStore: boolean;
    hasPreviousRepair: boolean;
    customerName: string;
    customerCpf?: string;
    createdAt: string;
    updatedAt: string;
    observations?: string;
    history?: any[];
}

export type ProductCondition = 'Novo' | 'Seminovo' | 'CPO' | 'Openbox' | 'Reservado';

export interface PriceHistoryEntry {
    id: string;
    oldPrice: number;
    newPrice: number;
    changedBy: string;
    timestamp: string;
}

export interface StockHistoryEntry {
    id: string;
    oldStock: number;
    newStock: number;
    adjustment: number;
    reason: 'Entrada de Compra' | 'Ajuste Manual' | 'Venda' | 'Exclusão de Compra' | 'Venda Cancelada' | 'Edição de Produto' | 'Lançamento de Compra' | 'Cancelamento de Venda' | string;
    relatedId?: string;
    timestamp: string;
    changedBy: string;
    details?: string; // Additional info (e.g. Purchase ID, Client Name, Payment Method)
    previousLocation?: string;
    newLocation?: string;
}

export interface ProductVariation {
    gradeId: string;
    gradeName: string;
    valueId: string;
    valueName: string;
}

export interface ProductChecklist {
    [key: string]: boolean | string | number | undefined; // For toggle switches and text fields
    notes?: string;
    services?: string;
    checklistDate?: string;
    repairCost?: number;
}


export interface Product {
    id: string;
    sku: string;
    brand: string;
    category: string;
    model: string;
    price: number;
    wholesalePrice?: number; // Preço de Atacado (ATC)
    costPrice?: number;
    additionalCostPrice?: number;
    totalCostPrice?: number;
    markup?: number;
    stock: number;
    minimumStock?: number;
    serialNumber: string;
    imei1: string;
    imei2?: string;
    batteryHealth: number;
    condition: ProductCondition;
    warranty: string;
    createdAt: string;
    updatedAt: string;
    createdBy: string;
    color?: string;
    storageLocation?: string;
    storage?: number;
    purchaseOrderId?: string;
    purchaseItemId?: string;
    supplierId?: string;
    priceHistory?: PriceHistoryEntry[];
    stockHistory?: StockHistoryEntry[];
    variations?: ProductVariation[];
    barcodes?: string[];
    origin?: 'Compra' | 'Troca' | 'Comprado de Cliente';
    checklist?: ProductChecklist;
    observations?: string;
    photos?: string[];
    accessories?: string[];
    apple_warranty_until?: string;
    unit?: string; // Unidade de medida (Un, Kg, Mt)

    // Commission configuration
    commission_enabled?: boolean;
    commission_type?: 'fixed' | 'percentage';
    commission_value?: number;
    discount_limit_type?: 'fixed' | 'percentage';
    discount_limit_value?: number;
}

export interface Service {
    id: string;
    name: string;
    description?: string;
    price: number;
    cost: number;
    warranty?: string; // e.g. "90 dias", "3 meses"
    commission_enabled?: boolean;
    commission_type?: 'fixed' | 'percentage';
    commission_value?: number;
    createdAt: string;
    updatedAt: string;
}

export interface ServiceOrderChecklist {
    scratch?: boolean;
    cracked_screen?: boolean;
    dented?: boolean;
    no_power?: boolean;
    no_wifi?: boolean;
    bad_battery?: boolean;
    front_camera_fail?: boolean;
    rear_camera_fail?: boolean;
    no_sound?: boolean;
    mic_fail?: boolean;
    others?: boolean;
    othersDescription?: string;
}

export interface ServiceOrderItem {
    id: string;
    catalogItemId?: string;
    description: string;
    type: 'service' | 'part';
    price: number;
    cost?: number;
    quantity: number;
    warranty?: string;
}

// Snapshot imutável do cliente capturado no momento da criação da OS
export interface CustomerSnapshot {
    id: string;
    name: string;
    phone?: string;
    email?: string;
    cpf?: string;
    rg?: string;
    instagram?: string;
    address?: {
        street?: string;
        number?: string;
        complement?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
        zip?: string;
    };
}

// Snapshot imutável do aparelho capturado no momento da criação da OS
export interface DeviceSnapshot {
    id: string;
    brand?: string;
    category?: string;
    model?: string;
    imei?: string;
    imei2?: string;
    serialNumber?: string;
    color?: string;
    storage?: string;
    type?: string;
    observations?: string;
}

export interface ServiceOrder {
    id: string;
    displayId: number;
    customerId: string;
    customerName: string;
    deviceModel: string;
    imei: string;
    imei2?: string;
    serialNumber?: string;
    passcode?: string;
    patternLock?: number[];
    checklist: ServiceOrderChecklist;
    defectDescription: string;
    technicalReport?: string;
    observations?: string;
    status: 'Aberto' | 'Em Análise' | 'Aguardando Aprovação' | 'Aprovado' | 'Em Andamento' | 'Concluído' | 'Entregue e Faturado' | 'Cancelado';
    items: ServiceOrderItem[];
    payments?: Payment[];
    subtotal: number;
    discount: number;
    total: number;
    createdAt: string;
    updatedAt: string;
    responsibleId: string;
    responsibleName: string;
    attendantId?: string;
    attendantName?: string;
    estimatedDate?: string;
    color?: string;
    photos?: string[];
    entryDate: string;
    exitDate?: string;
    attendantObservations?: string;
    customerDeviceId?: string;
    trackingToken?: string;
    phone?: string;
    isQuick?: boolean;
    cancellationReason?: string;
    receiptTermId?: string;
    isWarranty?: boolean;
    parentOsId?: string;
    osType?: string;
    // Snapshots imutáveis gravados no momento da criação da OS
    customerSnapshot?: CustomerSnapshot;
    deviceSnapshot?: DeviceSnapshot;
}

// CartItem interface to be used across components like NewSaleModal.
export interface CartItem extends Product {
    quantity: number;
    salePrice: number;
    discountType: '%' | 'R$';
    discountValue: number;
    priceType?: 'sale' | 'cost' | 'wholesale';
    netTotal?: number;
}

export interface SaleItem {
    productId: string;
    quantity: number;
    unitPrice: number;
    priceType?: 'sale' | 'cost' | 'wholesale';
    discountType: '%' | 'R$';
    discountValue: number;
    netTotal: number;
    // Snapshot do nome no momento da venda (fallback quando produto é excluído)
    productName?: string;
    model?: string;
    costPrice?: number;
    additionalCostPrice?: number;
    imei1?: string;
    imei2?: string;
    serialNumber?: string;
    barcode?: string;
    description?: string;
    sku?: string;
    color?: string;
    storage?: string | number | null;
    condition?: string;
    batteryHealth?: number | null;
    warranty?: string;
    observations?: string;
}

export type PaymentMethodType = 'Pix' | 'Dinheiro' | 'Crédito' | 'Débito' | 'Aparelho na Troca' | 'Crediário' | string;

export interface Payment {
    id: string;
    method: PaymentMethodType;
    value: number;
    type?: string;
    fees?: number;
    feePercentage?: number;
    installments?: number;
    installmentsValue?: number;
    card?: string; // e.g. 'Crédito - Cartão de Crédito'
    tradeInDetails?: {
        productId?: string;
        model: string;
        serialNumber?: string;
        imei1?: string;
        imei2?: string;
        batteryHealth?: number;
        condition?: string;
        newProductPayload?: any;
    };
    creditDetails?: {
        entryAmount: number;
        installments: number;
        frequency: 'mensal' | 'quinzenal';
        firstDueDate: string;
        interestRate: number;
        totalAmount: number;
        installmentValue: number;
        totalInstallments: number;
    };
    internalNote?: string;
    pixVariation?: string; // Selected variation for Pix payments
}

export interface AmortizationEntry {
    number: number;
    installmentAmount: number;
    amortization: number;
    interest: number;
    remainingBalance: number;
}



export interface Sale {
    id: string;
    customerId: string;
    customerName?: string; // Snapshot of name at time of sale
    salespersonId: string;
    salespersonName?: string; // Snapshot of salesperson name
    items: SaleItem[];
    subtotal: number;
    total: number;
    payments: Payment[];
    date: string;
    posTerminal: string;
    status: 'Finalizada' | 'Pendente' | 'Cancelada' | 'Editada';
    origin: string;
    leadOrigin?: string;
    warrantyTerm?: string;
    observations?: string;
    internalObservations?: string;
    cancellationReason?: string;
    cashSessionId?: string;
    cashSessionDisplayId?: number;
    // Credit Amortization Rules
    interestRate?: number;
    totalFinanced?: number;
    installmentAmount?: number;
    currentDebtBalance?: number;
    amortizationTable?: AmortizationEntry[];
}

export interface Supplier {
    id: string;
    name: string;
    contactPerson: string;
    email: string;
    phone: string;
    cnpj: string;
    address: string;
    linkedCustomerId?: string;
    avatarUrl?: string;
    instagram?: string;
    contact2?: string;
}


export interface PurchaseItem {
    id: string;
    productId?: string; // Link to existing product
    productDetails: {
        brand: string;
        category: string;
        subCategory?: string;
        model: string;
        color: string;
        condition: ProductCondition;
        warranty: string;
        storageLocation: string;
        imei1?: string;
        imei2?: string;
        serialNumber?: string;
        batteryHealth?: number;
        wholesalePrice?: number;
    };
    quantity: number;
    unitCost: number;
    additionalUnitCost: number;
    finalUnitCost: number;
    hasImei?: boolean;
    minimumStock?: number;
    barcodes?: string[];
    controlByBarcode?: boolean;
}

export type StockStatus = 'Lançado' | 'Pendente' | 'Parcialmente Lançado' | 'Cancelada';
export type FinancialStatus = 'Pendente' | 'Pago';

export interface PurchaseOrder {
    id: string;
    displayId: number;
    locatorId: string;
    purchaseDate: string;
    origin: string;
    purchaseTerm?: string;
    supplierId: string;
    supplierName: string;
    items: PurchaseItem[];
    total: number;
    additionalCost: number;
    stockStatus: StockStatus;
    financialStatus: FinancialStatus;
    status?: 'Pendente' | 'Cancelada' | 'Finalizada';
    cancellationReason?: string;
    createdAt: string;
    createdBy: string;
    isCustomerPurchase?: boolean;
    observations?: string;
    dollarRate?: number;
    shippingCost?: number;
    shippingType?: 'R$' | 'US$' | '%';
}

export interface CashMovement {
    id: string;
    type: 'suprimento' | 'sangria';
    amount: number;
    reason: string;
    timestamp: string;
    userId: string;
}

export interface CashSession {
    id: string;
    displayId: number;
    openTime: string;
    closeTime?: string;
    status: 'aberto' | 'fechado';
    openingBalance: number; // Abertura
    withdrawals: number;    // Sangria
    deposits: number;       // Suprimento
    transactionsValue: number; // Movimentação
    cashInRegister: number;
    userId: string;
    movements?: CashMovement[];
}

export interface CreditSettings {
    id: string;
    defaultInterestRate: number;
    lateFeePercentage: number;
}

export interface CreditInstallment {
    id: string;
    saleId: string;
    customerId: string;
    installmentNumber: number;
    totalInstallments: number;
    dueDate: string;
    amount: number;
    status: 'pending' | 'paid' | 'partial' | 'overdue';
    amountPaid: number;
    interestApplied: number;
    penaltyApplied: number;
    paidAt?: string;
    createdAt?: string;
    paymentMethod?: string;
    observation?: string;
    description?: string; // Aviso de data retroativa ou alteração de data
    amortizationValue?: number;
    interestValue?: number;
    remainingBalance?: number;

    // UI Helper fields (calculated or joined)
    saleDisplayId?: string | number;
    customerName?: string;
    customerPhone?: string;
}

export interface TodaySale {
    id: string;
    time: string;
    product: string;
    amount: number;
    profit: number;
}

export interface Brand {
    id: string;
    name: string;
}

export interface Category {
    id: string;
    name: string;
    brandId: string;
}

export interface ProductModel {
    id: string;
    name: string;
    categoryId: string;
    imageUrl?: string;
}

export interface Grade {
    id: string;
    name: string;
}

export interface GradeValue {
    id: string;
    name: string;
    gradeId: string;
}

export enum AuditActionType {
    CREATE = 'CREATE',
    UPDATE = 'UPDATE',
    DELETE = 'DELETE',
    SALE_CREATE = 'SALE_CREATE',
    SALE_CANCEL = 'SALE_CANCEL',
    STOCK_ADJUST = 'STOCK_ADJUST',
    STOCK_LAUNCH = 'STOCK_LAUNCH',
    PURCHASE_LAUNCH = 'PURCHASE_LAUNCH',
    STOCK_REVERT = 'STOCK_REVERT',
    LOGIN = 'LOGIN',
    LOGOUT = 'LOGOUT',
    CASH_OPEN = 'CASH_OPEN',
    CASH_CLOSE = 'CASH_CLOSE',
    CASH_WITHDRAWAL = 'CASH_WITHDRAWAL',
    CASH_SUPPLY = 'CASH_SUPPLY',
    COMMISSION_CREATE = 'COMMISSION_CREATE',
    COMMISSION_CANCEL = 'COMMISSION_CANCEL',
    COMMISSION_CLOSE = 'COMMISSION_CLOSE',
    COMMISSION_PAY = 'COMMISSION_PAY',
    COMMISSION_RECALCULATE = 'COMMISSION_RECALCULATE',
    BULK_PRICE_UPDATE = 'BULK_PRICE_UPDATE',
}

export enum AuditEntityType {
    PRODUCT = 'PRODUCT',
    CUSTOMER = 'CUSTOMER',
    SUPPLIER = 'SUPPLIER',
    SALE = 'SALE',
    PURCHASE_ORDER = 'PURCHASE_ORDER',
    USER = 'USER',
    PAYMENT_METHOD = 'PAYMENT_METHOD',
    BRAND = 'BRAND',
    CATEGORY = 'CATEGORY',
    PRODUCT_MODEL = 'PRODUCT_MODEL',
    GRADE = 'GRADE',
    GRADE_VALUE = 'GRADE_VALUE',
    WARRANTY = 'WARRANTY',
    STORAGE_LOCATION = 'STORAGE_LOCATION',
    CONDITION = 'CONDITION',
    RECEIPT_TERM = 'RECEIPT_TERM',
    PERMISSION_PROFILE = 'PERMISSION_PROFILE',
    CASH_SESSION = 'CASH_SESSION',
    SERVICE = 'SERVICE',
    SERVICE_ORDER = 'SERVICE_ORDER',
    COMMISSION = 'COMMISSION',
    ORCAMENTO = 'ORCAMENTO',
    BANCO_HORAS = 'BANCO_HORAS',
}

export interface AuditLog {
    id: string;
    timestamp: string;
    userId: string;
    userName: string;
    action: AuditActionType;
    entity: AuditEntityType;
    entityId?: string;
    details: string;
}

export interface ProductConditionParameter {
    id: string;
    name: string;
}

export interface StorageLocationParameter {
    id: string;
    name: string;
}

export interface WarrantyParameter {
    id: string;
    name: string;
    days: number;
}

export interface ChecklistItemParameter {
    id: string;
    name: string;
}


export interface InstallmentRate {
    installments: number;
    rate: number;
}

export interface CardConfigData {
    debitRate: number;
    creditWithInterestRates: InstallmentRate[]; // Customer pays
    creditNoInterestRates: InstallmentRate[];   // Seller pays
}

export type PaymentMethodCategory = 'cash' | 'card' | 'pending';

export interface PaymentMethodParameter {
    id: string;
    name: string;
    type: PaymentMethodCategory;
    active: boolean;
    allowInternalNotes?: boolean;
    config?: CardConfigData;
    variations?: string[];
}

export interface CompanyInfo {
    id?: string;
    slug?: string;
    name: string;
    razaoSocial?: string;
    logoUrl?: string;
    cnpj?: string;
    inscricaoEstadual?: string;
    address?: string;
    numero?: string;
    complemento?: string;
    bairro?: string;
    city?: string;
    state?: string;
    cep?: string;
    email?: string;
    whatsapp?: string;
    instagram?: string;
    isCatalogOnline?: boolean;
    catalogOfflineMessage?: string;
    catalogOfflineImageUrl?: string;
    // Telegram Bot Integration (multi-tenant)
    telegramBotToken?: string;
    telegramChatId?: string;
}


export interface ReceiptTermSection {
    content: string;
    showOnReceipt: boolean;
}

export interface ReceiptTermParameter {
    id: string;
    name: string;
    warrantyTerm?: ReceiptTermSection;
    warrantyExclusions?: ReceiptTermSection;
    imageRights?: ReceiptTermSection;
}

// Catalog Module
export interface CatalogEvent {
    id: string;
    event_type: 'PAGE_VIEW' | 'WHATSAPP_CLICK' | 'CART_ADD';
    product_id?: string;
    catalog_item_id?: string;
    created_at: string;
}

export interface CatalogItem {
    id: string;
    productId: string;
    displayOrder: number;
    costPrice: number;
    salePrice: number;
    cardPrice: number;
    installments: number;
    section: string;
    isActive: boolean;
    imageUrl?: string;
    imageUrls?: string[];
    condition: string;
    batteryHealth?: number;
    productName: string;
    productBrand: string;
    productCategory: string;
    description?: string;
    createdAt: string;
    updatedAt: string;
    // Joined from products table
    product?: Product;
}

// Financial Module
export interface TransactionCategory {
    id: string;
    name: string;
    type: 'income' | 'expense';
    group_name: string;
    icon?: string;
    color?: string;
    is_default?: boolean;
    company_id?: string;
}

export interface FinancialTransaction {
    id: string;
    type: 'income' | 'expense';
    description: string;
    amount: number;
    category_id: string;
    category?: TransactionCategory;
    due_date: string;
    payment_date?: string;
    status: 'pending' | 'paid' | 'overdue';
    payment_method?: string;
    entity_name?: string;
    entity_type?: 'customer' | 'supplier';
    is_recurring: boolean;
    recurrence_interval?: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
    attachment_url?: string;
    notes?: string;
    company_id?: string;
    created_by?: string;
    created_at: string;
    updated_at?: string;
}

// CRM Module
export type CrmColumn = 'new_leads' | 'negotiating' | 'awaiting_stock' | 'awaiting_payment' | 'won' | 'lost';
export type CrmPriority = 'hot' | 'warm' | 'cold';
export type CrmOrigin = 'instagram' | 'whatsapp' | 'indicacao' | 'passante' | 'olx' | 'site' | 'outro';

export interface CrmDeal {
    id: string;
    client_id?: string;
    client_name?: string;
    client_phone?: string;
    status_column: CrmColumn;
    value: number;
    product_interest?: string;
    priority: CrmPriority;
    origin?: CrmOrigin;
    assigned_to?: string;
    assigned_to_name?: string;
    follow_up_date?: string;
    notes?: string;
    sort_order: number;
    company_id?: string;
    created_by?: string;
    created_at: string;
    updated_at?: string;
}

export interface CrmActivity {
    id: string;
    deal_id: string;
    type: 'note' | 'status_change' | 'follow_up' | 'whatsapp' | 'call';
    content: string;
    created_by?: string;
    created_by_name?: string;
    created_at: string;
}

// Inventory Movements
export type MovementType = 'entrada' | 'saida';
export type MovementReason = 'Avaria' | 'Perda' | 'Uso Interno' | 'Bonificação' | 'Ajuste Manual' | 'Devolução' | 'Transferência para Filial' | 'Recebimento de Filial' | 'Outro';

export interface InventoryMovement {
    id: string;
    product_id: string;
    product_name?: string;
    imei?: string;
    serial_number?: string;
    movement_type: 'entrada' | 'saida';
    quantity: number;
    reason: MovementReason | string;
    custom_reason?: string;
    user_id: string;
    user_name: string;
    company_id?: string;
    created_at: string;
    transfer_from_branch_id?: string;
    transfer_to_branch_id?: string;
}

// Orçamentos Module
export interface OrcamentoItem {
    id: string;
    orcamento_id: string;
    produto_id?: string;
    nome_produto_snapshot: string;
    sku_snapshot?: string;
    preco_unitario_snapshot: number;
    custo_snapshot: number;
    quantidade: number;
    desconto: number;
    subtotal: number;
    metadata_snapshot?: Record<string, any>;
    created_at: string;
}

export type OrcamentoStatus = 'draft' | 'finalizado' | 'expirado' | 'convertido';

export interface Orcamento {
    id: string;
    numero: string;
    vendedor_id: string;
    cliente_id?: string;
    status: OrcamentoStatus;
    subtotal: number;
    desconto_total: number;
    juros_total: number;
    total_final: number;
    forma_pagamento_snapshot?: Record<string, any>;
    condicoes_pagamento_snapshot?: Record<string, any>[];
    validade_em?: string;
    convertido_em?: string;
    venda_id?: string;
    observacoes?: string;
    probabilidade_fechamento_percentual?: number;
    created_at: string;
    updated_at: string;
    itens?: OrcamentoItem[];
}

// Commission Module
export type CommissionStatus = 'on_hold' | 'pending' | 'cancelled' | 'closed' | 'paid';

export interface Commission {
    id: string;
    sale_id: string;
    sale_item_index: number;
    seller_id: string;
    product_id: string;
    product_name?: string;
    unit_price: number;
    quantity: number;
    discount_value: number;
    discount_type: string;
    net_total: number;
    commission_type: 'fixed' | 'percentage';
    commission_rate: number;
    commission_amount: number;
    status: CommissionStatus;
    period_reference?: string;
    payment_date?: string;
    payment_method?: string;
    payment_notes?: string;
    created_at: string;
    updated_at: string;
    // Joined fields for UI
    seller_name?: string;
    sale_display_id?: string;
    customer_name?: string;
}

export interface CommissionAuditLog {
    id: string;
    commission_id: string;
    action_type: 'created' | 'recalculated' | 'cancelled' | 'closed' | 'paid' | 'status_change';
    old_value?: number;
    new_value?: number;
    old_status?: string;
    new_status?: string;
    reason?: string;
    user_id?: string;
    user_name?: string;
    created_at: string;
}

// ============================================================
// MÓDULO: Avaliação Trade-In
// ============================================================

export interface AvaliacaoSettings {
    id?: string;
    companyId: string;
    isActive: boolean;
    welcomeMessage?: string;
    logoUrl?: string;
    whatsapp?: string;
    collectContact: boolean;
    floorValue: number;
    validityDays?: number;
    createdAt?: string;
    updatedAt?: string;
}

export interface AvaliacaoDevice {
    id: string;
    companyId: string;
    brand: string;
    model: string;
    storageOptions: string[];
    colorOptions: string[];
    baseValues: Record<string, number>;
    isActive: boolean;
    displayOrder: number;
    createdAt?: string;
}

export interface AvaliacaoCondition {
    id: string;
    companyId: string;
    label: string;
    description?: string;
    deductionType: 'percentage' | 'fixed';
    deductionValue: number;
    icon?: string;
    displayOrder: number;
    isActive: boolean;
}

export interface AvaliacaoPart {
    id: string;
    companyId: string;
    label: string;
    deductionType: 'percentage' | 'fixed';
    deductionValue: number;
    isActive: boolean;
    displayOrder: number;
    requiresPhoto?: boolean;
    requiresNote?: boolean;
}

export type AvaliacaoLeadStatus = 'new' | 'contacted' | 'converted' | 'rejected';

export interface AvaliacaoLeadDeduction {
    label: string;
    type: 'percentage' | 'fixed';
    value: number;
    amount: number;
}

export interface AvaliacaoLead {
    id: string;
    companyId: string;
    deviceBrand: string;
    deviceModel: string;
    deviceStorage?: string;
    deviceColor?: string;
    conditionLabel: string;
    partsSelected: { id: string; label: string; deductionType: string; deductionValue: number; amount: number }[];
    baseValue: number;
    deductions: AvaliacaoLeadDeduction[];
    finalValue: number;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    status: AvaliacaoLeadStatus;
    notes?: string;
    createdAt: string;
    updatedAt?: string;
}
