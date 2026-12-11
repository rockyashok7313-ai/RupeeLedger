export type DocKind =
  | 'tax_invoice'
  | 'retail_pos'
  | 'export_invoice'
  | 'sez_invoice'
  | 'quotation'
  | 'proforma'
  | 'delivery_challan'
  | 'sales_order'
  | 'credit_note'
  | 'job_work_out'
  | 'service_request'
  | 'packing_list'
  | 'purchase_invoice'
  | 'purchase_order'
  | 'debit_note'
  | 'job_work_in';

export type DocDirection = 'sale' | 'purchase' | 'other';

export interface DocumentLineItem {
  id: string;
  inventoryId?: string;
  name: string;
  description?: string;
  hsnCode?: string;
  unit?: string;
  quantity: number;
  rate: number;
  discountPercent?: number;
  taxPercent: number;
  cessPercent?: number;
  amount: number;
  batchNo?: string;
  expiryDate?: string;
  size?: string;
  color?: string;
  serialNumbers?: string[];
  customCols?: Record<string, string>;
}

export interface EInvoiceMeta {
  irn: string;
  ackNo: string;
  ackDate: string;
  qrPayload: string;
  status: 'generated' | 'cancelled';
  generatedAt: number;
  cancelledReason?: string;
}

export interface EWayBillMeta {
  ewbNo: string;
  validUpto: string;
  transporterId?: string;
  transporterName?: string;
  vehicleNo?: string;
  distanceKm: number;
  mode: 'Road' | 'Rail' | 'Air' | 'Ship';
  supplyType: 'Outward' | 'Inward';
  status: 'generated' | 'cancelled';
  generatedAt: number;
}

export interface BusinessDocument {
  id: string;
  docKind: DocKind;
  docNumber: string;
  date: number;
  dueDate?: number;
  financialYear: string;
  partyId?: string;
  partyName: string;
  partyGstin?: string;
  partyPhone?: string;
  partyEmail?: string;
  partyAddress?: string;
  shippingAddress?: string;
  placeOfSupply?: string;
  supplyMode: 'CGST+SGST' | 'IGST' | 'ZERO_RATED';
  gstCalculationType: 'excluding' | 'including';
  currency: string;
  exchangeRate: number;
  lutNumber?: string;
  poRefNo?: string;
  challanRefNo?: string;
  originalInvoiceNo?: string;
  vehicleNo?: string;
  items: DocumentLineItem[];
  subtotal: number;
  discountTotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  cess: number;
  tcsAmount: number;
  roundoff: number;
  total: number;
  paidAmount: number;
  status: 'draft' | 'sent' | 'partial' | 'paid' | 'overdue' | 'cancelled' | 'converted';
  convertedFromId?: string;
  convertedToId?: string;
  eInvoice?: EInvoiceMeta;
  eWayBill?: EWayBillMeta;
  customFields?: Record<string, string>;
  terms?: string;
  notes?: string;
  attachmentIds?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface PartyMeta {
  clientId: string;
  group?: string;
  contactPerson?: string;
  registrationType?: 'Unregistered' | 'Regular' | 'Regular-Embassy/UN Body' | 'Regular-SEZ' | 'Regular - Deemed Exporter' | 'Composition';
  creditLimit?: number;
  creditDays?: number;
  openingBalance?: number;
  balanceType?: 'Debit' | 'Credit';
  email?: string;
  stateCode?: string;
  stateName?: string;
  pan?: string;
  address1?: string;
  address2?: string;
  landmark?: string;
  city?: string;
  country?: string;
  pincode?: string;
  distanceKm?: number;
  faxNo?: string;
  website?: string;
  note?: string;
  isActive?: boolean;
  gstStatus?: string;
  gstRegDate?: string;
  shippingAddress?: string;
  priceTier?: string;
  customFields?: Record<string, string>;
}

export interface ProductBatch {
  id: string;
  batchNo: string;
  mfgDate?: string;
  expiryDate?: string;
  size?: string;
  color?: string;
  qty: number;
  purchaseRate?: number;
  mrp?: number;
}

export interface ProductSerial {
  id: string;
  serialNo: string;
  status: 'available' | 'sold' | 'returned';
  warrantyMonths?: number;
  docNumber?: string;
}

export interface ProductMeta {
  inventoryId: string;
  itemType?: 'Product' | 'Service' | 'Additional Charges' | 'Non-Sellable';
  noItc?: boolean;
  cessPercent?: number;
  trackingMode: 'normal' | 'batch' | 'serial';
  lowStockAlert: number;
  allowNegativeStock: boolean;
  purchasePrice: number;
  mrp?: number;
  barcode?: string;
  category?: string;
  batches: ProductBatch[];
  serials: ProductSerial[];
  priceList: Record<string, number>;
}

export interface BomComponent {
  productId: string;
  productName: string;
  quantity: number;
  unit?: string;
}

export interface BomRecipe {
  id: string;
  finishedProductId: string;
  finishedProductName: string;
  outputQuantity: number;
  components: BomComponent[];
  notes?: string;
  createdAt: number;
}

export interface AdvancePayment {
  id: string;
  partyId: string;
  partyName: string;
  direction: 'inward' | 'outward';
  amount: number;
  adjustedAmount: number;
  date: number;
  paymentMethod: string;
  referenceNo?: string;
  notes?: string;
  createdAt: number;
}

export interface IncomeEntry {
  id: string;
  source: string;
  category: string;
  amount: number;
  date: number;
  paymentMethod: string;
  gstAmount?: number;
  notes?: string;
  createdAt: number;
}

export type PermissionModule =
  | 'dashboard'
  | 'sale'
  | 'purchase'
  | 'payment'
  | 'product'
  | 'customer'
  | 'expense'
  | 'report'
  | 'settings';

export interface PermissionSet {
  view: boolean;
  add: boolean;
  edit: boolean;
  remove: boolean;
}

export interface StaffAccount {
  id: string;
  name: string;
  phone: string;
  email: string;
  userId: string;
  password: string;
  role: 'Manager' | 'Accountant' | 'Billing Operator' | 'Inventory Clerk' | 'Viewer';
  active: boolean;
  permissions: Record<PermissionModule, PermissionSet>;
  timeAccess: {
    enabled: boolean;
    startTime: string; // "09:00"
    endTime: string;   // "19:00"
    allowedDays: number[]; // 0=Sun..6=Sat
  };
  createdAt: number;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: number;
  actor: string;
  action: 'Create' | 'Edit' | 'Delete' | 'Convert' | 'Print' | 'Export' | 'Compliance' | 'Auth';
  module: string;
  target: string;
  details: string;
}

export interface LoginLogEntry {
  id: string;
  timestamp: number;
  actor: string;
  method: string;
  device: string;
  location: string;
  status: 'Success' | 'Blocked (Outside Hours)' | 'Failed';
}

export interface GoDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  linkedType: 'invoice' | 'expense' | 'customer' | 'general';
  linkedId?: string;
  linkedLabel?: string;
  uploadedAt: number;
}

export type InvoiceTemplateId =
  | 'emerald_corporate'
  | 'navy_classic'
  | 'tally_traditional'
  | 'modern_minimal'
  | 'gst_detailed'
  | 'compact_a5'
  | 'thermal_80mm'
  | 'thermal_58mm'
  | 'export_international'
  | 'sez_zero_rated'
  | 'royal_gold'
  | 'clean_slate'
  | 'blue_ledger'
  | 'teal_grid'
  | 'service_pro';

export interface CustomFieldDef {
  id: string;
  label: string;
  appliesTo: 'invoice_header' | 'invoice_column' | 'party';
  defaultValue?: string;
}

export interface BankAccountEntry {
  id: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  branch?: string;
  upiId?: string;
  isDefault?: boolean;
}

export interface DispatchAddress {
  id: string;
  gstin: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  addressLine1: string;
  landmark: string;
  city: string;
  country: string;
  state: string;
  pincode: string;
}

export interface GoGstBatchFieldConfig {
  field: 'batchNo' | 'modelNo' | 'size' | 'mfgDate' | 'expiryDate';
  label: string;
  type: 'Text' | 'Date';
  status: boolean;
  required: boolean;
  print: boolean;
  dateFormat?: string;
}

export interface GoGstDocSeriesConfig {
  docType: string;
  prefix: string;
  postfix: string;
  title?: string;
  defaultPaymentType?: string;
  defaultDueDays?: number;
  completionDays?: number;
  disableTax?: boolean;
  disablePrice?: boolean;
  defaultProductNote?: string;
  headerType?: 'Default' | 'Designed' | 'Letterpad';
  templateName?: string;
  printSize?: 'A3' | 'A4' | 'A5';
  printOrientation?: 'Portrait' | 'Landscape';
  termsTitle?: string;
  termsDetail?: string;
}

export interface GoGstFullConfig {
  // Group 1: Settings
  creditsBalance: number;
  trackLoginLocation: boolean;
  ewayGspUserId: string;
  ewayGspPassword: string;
  eInvoiceEnabled: boolean;
  gstLookupProvider?: 'auto' | 'gstincheck' | 'appyflow' | 'sandbox' | 'custom_api';
  gstLookupApiKey?: string;
  gstLookupApiSecret?: string;
  gstLookupCustomUrl?: string;
  whatsappMode: 'web' | 'direct' | 'gogst' | 'meta_api';
  businessFullName: string;
  businessEmail: string;
  companyType: string;
  panNumber: string;
  landmark: string;
  pincode: string;
  city: string;
  stateName: string;
  iecNo: string;
  website: string;
  additionalLicences: { name: string; value: string }[];
  dispatchAddresses: DispatchAddress[];
  digitalSignEnabled: boolean;
  digitalSignFileName: string;
  smtpEnabled: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  bccEmail: string;
  bccEnabled: boolean;
  ccEmail: string;
  ccEnabled: boolean;
  phonePeEnabled: boolean;
  phonePeMerchantId: string;

  // Group 2: Application Settings
  invoiceBackgroundBase64?: string;
  invoiceFooterBase64?: string;
  enableRounding: boolean;
  roundingMode: 'Default' | 'Round Down' | 'Round Up';
  recordsPerPage: number;
  showLastSellingPrice: boolean;
  autoApplyLastSellingPrice: boolean;
  updateQtyKeepPriceOnTotal: boolean;
  highPrecisionUnitPrice: boolean;
  dateFormat: 'd-M-y' | 'd-m-y';
  fileNameFormat: string;
  enableProductNote: boolean;
  defaultProductNote: string;
  showExportShippingAll: boolean;
  suggestExpenseTitles: boolean;
  validateHsn: boolean;
  alertReverseCharge: boolean;
  alertPastFutureDate: boolean;
  enableAuditTrail: boolean;
  allowOtherCurrency: boolean;
  enablePaymentTermsAll: boolean;
  searchProductAnyWord: boolean;
  enableStickyNotes: boolean;
  showDiscountField: boolean;
  defaultDiscountType: 'Percentage' | 'Rupee';
  calcDiscountPerItem: boolean;
  showDiscountColAlways: boolean;
  showGeneralDiscount: boolean;
  generalDiscountLabel: string;
  showAmountAdjustment: boolean;
  amountAdjustmentLabel: string;
  applyAdjustmentOn: 'Amount After Tax' | 'Amount Taxable';
  showTotalDiscount: boolean;
  totalDiscountLabel: string;
  qtyDecimals: number;
  priceDecimals: number;
  taxableDecimals: number;
  gstRateDecimals: number;
  gstDecimals: number;
  currencyDecimals: number;
  billOfSupplyTitle: string;
  billOfSupplyDeclaration: string;
  autoMapDocConversion: boolean;

  // Product & Stock Options
  allowOversell: boolean;
  allowOversellDocs: Record<string, boolean>;
  hideOutOfStockProducts: boolean;
  hideOutOfStockBatches: boolean;
  restrictNewProductInDoc: boolean;
  serialFieldName: string;
  serialStrictMode: boolean;
  serialEnabledDocs: Record<string, boolean>;
  batchFields: GoGstBatchFieldConfig[];
  batchEnabledDocs: Record<string, boolean>;
  minBarcodeLength: number;
  focusAfterBarcodeScan: 'Next Row' | 'Price' | 'Quantity';
  alwaysNewRowOnScan: boolean;
  autoGenerateBarcode: boolean;

  // Print Options
  hideDispatchFrom: boolean;
  hideContactInHeader: boolean;
  showPanOnInvoice: boolean;
  showExporterDetails: boolean;
  showStaffInHeader: boolean;
  showBlankCustomFields: boolean;
  headerInPdfEmail: 'Same as Print' | 'Default' | 'Custom Designed';
  letterpadHeaderSize: number;
  showContactPerson: boolean;
  showPaymentReceived: boolean;
  showTotalOutstanding: boolean;
  showStateInCustomer: boolean;
  printShipToAll: boolean;
  showReverseCharge: boolean;
  hideDueDate: boolean;
  hideTransport: boolean;
  hideCurrencyRate: boolean;
  productImageLocation: string;
  hideRateColumn: boolean;
  hideQtyColumn: boolean;
  hideHsnColumn: boolean;
  showUomColumn: boolean;
  hideSrNoAdditional: boolean;
  hideTotalQty: boolean;
  showAdditionalInfoAll: boolean;
  showRoundOffOnInvoice: boolean;
  showPageNumber: boolean;
  printSignPdfEmailOnly: boolean;
  showHsnSummaryAll: boolean;
  hsnSummaryOption: 'GST' | 'GST + UOM' | 'GST + HSN';
  showSubtotalDiscount: boolean;
  showPaidBalanceOnInvoice: boolean;
  letterpadFooterSize: number;
  showCustomerSignatureBox: boolean;
  customerSignatureLabel: string;
  footerText: string;
  showFooterImageMode: 'Always' | 'PDF & Email';
  continuousMultiPagePrint: boolean;
  printHeaderEveryPage: boolean;
  showCustomerAllPages: boolean;
  printBlackAndWhite: boolean;
  invoiceBorderColor: string;
  invoiceBgColor: string;
  fontFamily: string;
  packingListBoxWise: boolean;

  // Bank Print & Payment Types
  upiQrWithAmount: boolean;
  paymentTypes: string[];

  // Per-doc Templates / Series / Terms
  docConfigs: Record<string, GoGstDocSeriesConfig>;

  // Shipping & Envelope, Translation, Templates, Reminders, Custom Header
  envelopeSize: 'DL (110x220mm)' | 'C5 (162x229mm)' | 'A4 Fold';
  shippingLabelSize: '4x6 Thermal' | 'A4 (4 per page)' | 'A5';
  shippingShowLogo: boolean;
  shippingShowPhone: boolean;
  shippingShowGstin: boolean;
  shippingDefaultCourier: string;
  documentLanguage: string;
  emailSubjectTemplate: string;
  emailBodyTemplate: string;
  whatsappMsgTemplate: string;
  autoReminderEnabled: boolean;
  reminderBeforeDays: number;
  reminderOnDueDate: boolean;
  reminderAfterDays: number;
  reminderChannels: { whatsapp: boolean; email: boolean; sms: boolean };
  useCustomHeader: boolean;
  customHeaderLayout: 'Logo Left' | 'Logo Center' | 'Logo Right' | 'Banner';
  customHeaderTagline: string;
  customHeaderColor: string;
  customHeaderImageBase64?: string;
}

export interface SuiteSettings {
  upiId: string;
  upiName: string;
  signatureBase64?: string;
  defaultTemplate: InvoiceTemplateId;
  financialYear: string;
  priceListTiers: string[];
  customFields: CustomFieldDef[];
  bankAccounts?: BankAccountEntry[];
  docPrefixPattern?: string;
  showUpiQrOnInvoice: boolean;
  showSignatureOnInvoice: boolean;
  defaultLutNumber?: string;
  reminderTemplate: string;
  goGstConfig?: GoGstFullConfig;
}

export interface GstSuiteState {
  documents: BusinessDocument[];
  partyMeta: Record<string, PartyMeta>;
  productMeta: Record<string, ProductMeta>;
  boms: BomRecipe[];
  advances: AdvancePayment[];
  incomes: IncomeEntry[];
  staffAccounts: StaffAccount[];
  activityLogs: ActivityLogEntry[];
  loginLogs: LoginLogEntry[];
  goDriveFiles: GoDriveFile[];
  suiteSettings: SuiteSettings;
}
