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
  creditLimit?: number;
  creditDays?: number;
  openingBalance?: number;
  email?: string;
  stateCode?: string;
  stateName?: string;
  pan?: string;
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
