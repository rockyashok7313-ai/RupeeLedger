import { getCurrentFYShort } from './gst-tools';
import type {
  ActivityLogEntry,
  GoGstFullConfig,
  GstSuiteState,
  LoginLogEntry,
  PermissionModule,
  PermissionSet,
  StaffAccount,
} from './gst-suite-types';

const DB_NAME = 'rupee-ledger-gst-suite';
const STORE_NAME = 'suite_state';
const LS_PREFIX = 'rupee_ledger_gst_suite_';

export const PERMISSION_MODULES: { id: PermissionModule; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'sale', label: 'Sale & Docs' },
  { id: 'purchase', label: 'Purchase' },
  { id: 'payment', label: 'Payments' },
  { id: 'product', label: 'Products & Stock' },
  { id: 'customer', label: 'Customers & Vendors' },
  { id: 'expense', label: 'Expense & Income' },
  { id: 'report', label: 'Reports & GSTR' },
  { id: 'settings', label: 'Settings & Team' },
];

export function makeFullPermissions(val = true): Record<PermissionModule, PermissionSet> {
  return {
    dashboard: { view: val, add: val, edit: val, remove: val },
    sale: { view: val, add: val, edit: val, remove: val },
    purchase: { view: val, add: val, edit: val, remove: val },
    payment: { view: val, add: val, edit: val, remove: val },
    product: { view: val, add: val, edit: val, remove: val },
    customer: { view: val, add: val, edit: val, remove: val },
    expense: { view: val, add: val, edit: val, remove: val },
    report: { view: val, add: val, edit: val, remove: val },
    settings: { view: val, add: val, edit: val, remove: val },
  };
}

export function defaultRolePermissions(role: StaffAccount['role']): Record<PermissionModule, PermissionSet> {
  if (role === 'Manager') return makeFullPermissions(true);
  if (role === 'Accountant') {
    const p = makeFullPermissions(true);
    p.settings = { view: true, add: false, edit: false, remove: false };
    return p;
  }
  if (role === 'Billing Operator') {
    const p = makeFullPermissions(false);
    p.dashboard = { view: true, add: false, edit: false, remove: false };
    p.sale = { view: true, add: true, edit: true, remove: false };
    p.customer = { view: true, add: true, edit: false, remove: false };
    p.product = { view: true, add: false, edit: false, remove: false };
    p.payment = { view: true, add: true, edit: false, remove: false };
    return p;
  }
  if (role === 'Inventory Clerk') {
    const p = makeFullPermissions(false);
    p.dashboard = { view: true, add: false, edit: false, remove: false };
    p.product = { view: true, add: true, edit: true, remove: false };
    p.purchase = { view: true, add: true, edit: false, remove: false };
    return p;
  }
  // Viewer
  const p = makeFullPermissions(false);
  for (const key of Object.keys(p) as PermissionModule[]) {
    p[key].view = true;
  }
  return p;
}

export const GO_GST_DOC_LABELS = [
  'Sale Invoice',
  'Delivery Challan',
  'Quotation',
  'Proforma',
  'Purchase Order',
  'Sale Order',
  'Job Work',
  'Credit Note',
  'Debit Note',
  'Purchase Invoice',
  'Multi Currency Invoice',
  'Payment Receipt',
  'Daily Expense',
  'Other Income',
  'Letters',
  'Packing List',
  'Service Request',
] as const;

export function createDefaultGoGstConfig(): GoGstFullConfig {
  const docConfigs: GoGstFullConfig['docConfigs'] = {};
  const prefixMap: Record<string, string> = {
    'Sale Invoice': 'INV',
    'Delivery Challan': 'DC',
    Quotation: 'QTN',
    Proforma: 'PI',
    'Purchase Order': 'PO',
    'Sale Order': 'SO',
    'Job Work': 'JW',
    'Credit Note': 'CN',
    'Debit Note': 'DN',
    'Purchase Invoice': 'PUR',
    'Multi Currency Invoice': 'EXP',
    'Payment Receipt': 'REC',
    'Daily Expense': 'EX',
    'Other Income': 'INC',
    Letters: 'LTR',
    'Packing List': 'PKL',
    'Service Request': 'SRV',
  };
  for (const docType of GO_GST_DOC_LABELS) {
    docConfigs[docType] = {
      docType,
      prefix: prefixMap[docType] || 'DOC',
      postfix: '/{{yy}}-{{cyy}}',
      title: docType.toUpperCase(),
      defaultPaymentType: 'CREDIT',
      defaultDueDays: 15,
      completionDays: 7,
      disableTax: false,
      disablePrice: false,
      defaultProductNote: '',
      headerType: 'Default',
      templateName: 'Template - 1',
      printSize: 'A4',
      printOrientation: 'Portrait',
      termsTitle: 'Terms & Conditions',
      termsDetail: '1. Goods once sold will not be taken back.\n2. Subject to local jurisdiction.',
    };
  }

  return {
    creditsBalance: 100,
    trackLoginLocation: true,
    ewayGspUserId: '',
    ewayGspPassword: '',
    eInvoiceEnabled: true,
    gstLookupProvider: 'auto',
    gstLookupApiKey: '',
    gstLookupApiSecret: '',
    gstLookupCustomUrl: '',
    whatsappMode: 'web',
    businessFullName: '',
    businessEmail: '',
    companyType: 'Proprietorship',
    panNumber: '',
    landmark: '',
    pincode: '',
    city: '',
    stateName: '',
    iecNo: '',
    website: '',
    additionalLicences: [],
    dispatchAddresses: [],
    digitalSignEnabled: false,
    digitalSignFileName: '',
    smtpEnabled: false,
    smtpHost: '',
    smtpPort: '587',
    smtpUser: '',
    bccEmail: '',
    bccEnabled: false,
    ccEmail: '',
    ccEnabled: false,
    phonePeEnabled: false,
    phonePeMerchantId: '',
    enableRounding: true,
    roundingMode: 'Default',
    recordsPerPage: 20,
    showLastSellingPrice: true,
    autoApplyLastSellingPrice: false,
    updateQtyKeepPriceOnTotal: false,
    highPrecisionUnitPrice: false,
    dateFormat: 'd-M-y',
    fileNameFormat: '{{doc-type}}-{{doc-id}}-{{company-name}}',
    enableProductNote: true,
    defaultProductNote: '',
    showExportShippingAll: false,
    suggestExpenseTitles: true,
    validateHsn: true,
    alertReverseCharge: true,
    alertPastFutureDate: false,
    enableAuditTrail: true,
    allowOtherCurrency: true,
    enablePaymentTermsAll: true,
    searchProductAnyWord: true,
    enableStickyNotes: false,
    showDiscountField: true,
    defaultDiscountType: 'Percentage',
    calcDiscountPerItem: true,
    showDiscountColAlways: false,
    showGeneralDiscount: false,
    generalDiscountLabel: 'Discount',
    showAmountAdjustment: false,
    amountAdjustmentLabel: 'Adjustment',
    applyAdjustmentOn: 'Amount After Tax',
    showTotalDiscount: false,
    totalDiscountLabel: 'Total Discount',
    qtyDecimals: 2,
    priceDecimals: 2,
    taxableDecimals: 2,
    gstRateDecimals: 2,
    gstDecimals: 2,
    currencyDecimals: 2,
    billOfSupplyTitle: 'BILL OF SUPPLY',
    billOfSupplyDeclaration: 'Composition taxable person, not eligible to collect tax on supplies.',
    autoMapDocConversion: true,
    allowOversell: true,
    allowOversellDocs: { 'Job Work': true, Proforma: true, 'Sale Order': true, 'Service Request': true },
    hideOutOfStockProducts: false,
    hideOutOfStockBatches: false,
    restrictNewProductInDoc: false,
    serialFieldName: 'Serial No.',
    serialStrictMode: false,
    serialEnabledDocs: { Quotation: false, 'Proforma Invoice': false, 'Sale Order': false, 'Delivery Challan': true, 'Service Request': true },
    batchFields: [
      { field: 'batchNo', label: 'Batch No.', type: 'Text', status: true, required: false, print: true },
      { field: 'modelNo', label: 'Model No.', type: 'Text', status: false, required: false, print: false },
      { field: 'size', label: 'Size', type: 'Text', status: true, required: false, print: true },
      { field: 'mfgDate', label: 'Mfg. Date', type: 'Date', status: false, required: false, print: false, dateFormat: 'M-Y' },
      { field: 'expiryDate', label: 'Expiry Date', type: 'Date', status: true, required: false, print: true, dateFormat: 'M-Y' },
    ],
    batchEnabledDocs: { Quotation: false, 'Proforma Invoice': false, 'Delivery Challan': true, 'Purchase Order': false, 'Sale Order': false, 'Job Work': false, 'Service Request': false },
    minBarcodeLength: 4,
    focusAfterBarcodeScan: 'Next Row',
    alwaysNewRowOnScan: false,
    autoGenerateBarcode: true,
    hideDispatchFrom: false,
    hideContactInHeader: false,
    showPanOnInvoice: true,
    showExporterDetails: false,
    showStaffInHeader: false,
    showBlankCustomFields: false,
    headerInPdfEmail: 'Same as Print',
    letterpadHeaderSize: 105,
    showContactPerson: true,
    showPaymentReceived: true,
    showTotalOutstanding: false,
    showStateInCustomer: true,
    printShipToAll: false,
    showReverseCharge: true,
    hideDueDate: false,
    hideTransport: false,
    hideCurrencyRate: false,
    productImageLocation: 'None',
    hideRateColumn: false,
    hideQtyColumn: false,
    hideHsnColumn: false,
    showUomColumn: true,
    hideSrNoAdditional: false,
    hideTotalQty: false,
    showAdditionalInfoAll: true,
    showRoundOffOnInvoice: true,
    showPageNumber: true,
    printSignPdfEmailOnly: false,
    showHsnSummaryAll: true,
    hsnSummaryOption: 'GST',
    showSubtotalDiscount: true,
    showPaidBalanceOnInvoice: true,
    letterpadFooterSize: 0,
    showCustomerSignatureBox: false,
    customerSignatureLabel: "Receiver's Signature",
    footerText: 'This is a computer generated {{doc-type}}.',
    showFooterImageMode: 'Always',
    continuousMultiPagePrint: false,
    printHeaderEveryPage: true,
    showCustomerAllPages: true,
    printBlackAndWhite: false,
    invoiceBorderColor: '#0070C0',
    invoiceBgColor: '#E8F3FD',
    fontFamily: 'Roboto',
    packingListBoxWise: true,
    upiQrWithAmount: true,
    paymentTypes: ['CREDIT', 'CASH', 'CHEQUE', 'ONLINE', 'C.NOTE', 'D.NOTE', 'BANK', 'TDS', 'Bad Debts / Kasar', 'Currency Exchange Loss', 'Currency Exchange Gain'],
    docConfigs,
    envelopeSize: 'DL (110x220mm)',
    shippingLabelSize: '4x6 Thermal',
    shippingShowLogo: true,
    shippingShowPhone: true,
    shippingShowGstin: true,
    shippingDefaultCourier: 'BlueDart / DTDC',
    documentLanguage: 'English',
    emailSubjectTemplate: '{{doc-type}} {{doc-id}} from {{company-name}}',
    emailBodyTemplate: 'Dear {{party}},\n\nPlease find attached {{doc-type}} #{{doc-id}} dated {{doc-date}} for {{amount}}.\n\nRegards,\n{{company-name}}',
    whatsappMsgTemplate: 'Hello {{party}}, your {{doc-type}} #{{doc-id}} of {{amount}} is ready. {{upi_link}}',
    autoReminderEnabled: true,
    reminderBeforeDays: 3,
    reminderOnDueDate: true,
    reminderAfterDays: 7,
    reminderChannels: { whatsapp: true, email: true, sms: false },
    useCustomHeader: false,
    customHeaderLayout: 'Logo Left',
    customHeaderTagline: 'Quality Products & GST Compliant Billing',
    customHeaderColor: '#00A878',
  };
}

export function createDefaultSuiteState(): GstSuiteState {
  return {
    documents: [],
    partyMeta: {},
    productMeta: {},
    boms: [],
    advances: [],
    incomes: [],
    staffAccounts: [],
    activityLogs: [],
    loginLogs: [],
    goDriveFiles: [],
    suiteSettings: {
      upiId: '',
      upiName: '',
      defaultTemplate: 'emerald_corporate',
      financialYear: getCurrentFYShort(),
      priceListTiers: ['Retail', 'Wholesale', 'Distributor'],
      customFields: [],
      bankAccounts: [],
      showUpiQrOnInvoice: true,
      showSignatureOnInvoice: true,
      defaultLutNumber: '',
      reminderTemplate:
        'Hello {party}, gentle reminder for Invoice {docNo} of {amount} (Due: {dueDate}). Please pay via UPI: {upiId}. Thank you!',
      goGstConfig: createDefaultGoGstConfig(),
    },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadSuiteState(scopeKey: string): Promise<GstSuiteState> {
  const defaults = createDefaultSuiteState();
  try {
    const db = await openDb();
    try {
      const stored = await new Promise<Partial<GstSuiteState> | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(scopeKey);
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
      });
      if (stored && typeof stored === 'object') {
        return {
          ...defaults,
          ...stored,
          suiteSettings: {
            ...defaults.suiteSettings,
            ...(stored.suiteSettings || {}),
            goGstConfig: {
              ...defaults.suiteSettings.goGstConfig!,
              ...(stored.suiteSettings?.goGstConfig || {}),
            },
          },
        };
      }
    } finally {
      db.close();
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${scopeKey}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        suiteSettings: {
          ...defaults.suiteSettings,
          ...(parsed.suiteSettings || {}),
          goGstConfig: {
            ...defaults.suiteSettings.goGstConfig!,
            ...(parsed.suiteSettings?.goGstConfig || {}),
          },
        },
      };
    }
  } catch {
    // Ignore corrupt JSON
  }

  return defaults;
}

export async function saveSuiteState(scopeKey: string, state: GstSuiteState): Promise<void> {
  try {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(state, scopeKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return;
    } finally {
      db.close();
    }
  } catch {
    // Fallback to localStorage without GoDrive blobs if quota tight
  }

  try {
    localStorage.setItem(`${LS_PREFIX}${scopeKey}`, JSON.stringify(state));
  } catch {
    const slim = { ...state, goDriveFiles: state.goDriveFiles.slice(0, 5) };
    try {
      localStorage.setItem(`${LS_PREFIX}${scopeKey}`, JSON.stringify(slim));
    } catch {
      // Best effort
    }
  }
}

export function isWithinStaffAccessWindow(staff: StaffAccount, now = new Date()): boolean {
  if (!staff.active) return false;
  if (!staff.timeAccess?.enabled) return true;
  const day = now.getDay();
  if (staff.timeAccess.allowedDays?.length && !staff.timeAccess.allowedDays.includes(day)) {
    return false;
  }
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const start = staff.timeAccess.startTime || '00:00';
  const end = staff.timeAccess.endTime || '23:59';
  return hhmm >= start && hhmm <= end;
}

export function hasStaffPermission(
  activeStaff: StaffAccount | null,
  module: PermissionModule,
  action: keyof PermissionSet,
): boolean {
  if (!activeStaff) return true; // Business owner has full access
  return Boolean(activeStaff.permissions?.[module]?.[action]);
}

export function appendActivityLog(
  logs: ActivityLogEntry[],
  entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>,
): ActivityLogEntry[] {
  const next: ActivityLogEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  return [next, ...logs].slice(0, 500);
}

export function appendLoginLog(
  logs: LoginLogEntry[],
  entry: Omit<LoginLogEntry, 'id' | 'timestamp'>,
): LoginLogEntry[] {
  const next: LoginLogEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  return [next, ...logs].slice(0, 200);
}
