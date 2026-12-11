import type { BusinessDocument, DocKind, InvoiceTemplateId } from './gst-suite-types';

export const INDIAN_STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman & Diu',
  '26': 'Dadra & Nagar Haveli',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

const PAN_ENTITY_TYPES: Record<string, string> = {
  P: 'Proprietorship / Individual',
  C: 'Private / Public Limited Company',
  H: 'Hindu Undivided Family (HUF)',
  F: 'Partnership / LLP',
  A: 'Association of Persons (AOP)',
  T: 'Trust',
  B: 'Body of Individuals (BOI)',
  L: 'Local Authority',
  J: 'Artificial Juridical Person',
  G: 'Government',
};

const GSTIN_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export type PartyRegistrationType =
  | 'Unregistered'
  | 'Regular'
  | 'Regular-Embassy/UN Body'
  | 'Regular-SEZ'
  | 'Regular - Deemed Exporter'
  | 'Composition';

export interface GstinPortalLookupResult {
  found: boolean;
  source: 'appyflow' | 'gstincheck' | 'sandbox' | 'custom_api' | 'local_checksum';
  gstin: string;
  legalName?: string;
  tradeName?: string;
  contactPerson?: string;
  pan: string;
  stateCode: string;
  stateName: string;
  registrationType?: PartyRegistrationType;
  status?: string;
  registrationDate?: string;
  constitutionOfBusiness?: string;
  natureOfBusiness?: string[];
  address1?: string;
  address2?: string;
  landmark?: string;
  city?: string;
  pincode?: string;
  country?: string;
  fullAddress?: string;
  needsApiKey?: boolean;
  message?: string;
}

const gstLookupMemoryCache = new Map<string, GstinPortalLookupResult>();

/**
 * Looks up GSTIN details via /api/gst/lookup (server-side GST portal/GSP proxy)
 * and always falls back cleanly to local checksum/state/PAN extraction.
 */
export async function lookupGstinPortal(
  rawGstin: string,
  options?: {
    provider?: 'auto' | 'gstincheck' | 'appyflow' | 'sandbox' | 'custom_api';
    apiKey?: string;
    apiSecret?: string;
    customUrl?: string;
    skipCache?: boolean;
  },
): Promise<GstinPortalLookupResult | { error: string; found: false }> {
  const check = validateGSTIN(rawGstin);
  if (!check.valid) {
    return { found: false, error: check.error || 'Invalid 15-character GSTIN.' };
  }

  const cacheKey = `${check.gstin}:${options?.provider || 'auto'}:${Boolean(options?.apiKey)}`;
  if (!options?.skipCache && gstLookupMemoryCache.has(cacheKey)) {
    return gstLookupMemoryCache.get(cacheKey)!;
  }

  const localFallback: GstinPortalLookupResult = {
    found: false,
    needsApiKey: true,
    source: 'local_checksum',
    gstin: check.gstin,
    pan: check.pan,
    stateCode: check.stateCode,
    stateName: check.stateName,
    country: 'India',
    registrationType: 'Regular',
    constitutionOfBusiness: check.entityType,
    message: `Checksum valid (${check.stateName} · PAN ${check.pan}). Connect a GST Verification API Key for live Legal Name & Address auto-fill.`,
  };

  try {
    const res = await fetch('/api/gst/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gstin: check.gstin,
        provider: options?.provider || 'auto',
        apiKey: options?.apiKey || undefined,
        apiSecret: options?.apiSecret || undefined,
        customUrl: options?.customUrl || undefined,
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return localFallback;
    }

    const data = (await res.json()) as GstinPortalLookupResult & { error?: string };
    if (!res.ok) {
      return { ...localFallback, message: data.error || localFallback.message };
    }

    if (data.found) {
      gstLookupMemoryCache.set(cacheKey, data);
    }
    return data;
  } catch {
    return localFallback;
  }
}

export interface GstinInspection {
  valid: boolean;
  checksumValid: boolean;
  gstin: string;
  stateCode: string;
  stateName: string;
  pan: string;
  entityCode: string;
  entityType: string;
  registrationCount: string;
  error?: string;
}

export function validateGSTIN(raw: string): GstinInspection {
  const gstin = raw.trim().toUpperCase();
  const basePattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  const stateCode = gstin.slice(0, 2);
  const stateName = INDIAN_STATE_CODES[stateCode] || 'Unknown State';
  const pan = gstin.slice(2, 12);
  const entityCode = gstin.charAt(5);
  const entityType = PAN_ENTITY_TYPES[entityCode] || 'Business Entity';
  const registrationCount = gstin.charAt(12) || '1';

  if (gstin.length !== 15 || !basePattern.test(gstin)) {
    return {
      valid: false,
      checksumValid: false,
      gstin,
      stateCode,
      stateName,
      pan,
      entityCode,
      entityType,
      registrationCount,
      error: 'GSTIN must be 15 alphanumeric characters (e.g. 27ABCDE1234F1Z5).',
    };
  }

  if (!INDIAN_STATE_CODES[stateCode]) {
    return {
      valid: false,
      checksumValid: false,
      gstin,
      stateCode,
      stateName,
      pan,
      entityCode,
      entityType,
      registrationCount,
      error: `Invalid state code "${stateCode}" in GSTIN.`,
    };
  }

  // Official GSTIN mod-36 Luhn check digit verification
  let factor = 1;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const codePoint = GSTIN_CHARS.indexOf(gstin[i]);
    const digit = factor * codePoint;
    const quotient = Math.floor(digit / 36);
    const remainder = digit % 36;
    sum += quotient + remainder;
    factor = factor === 1 ? 2 : 1;
  }
  const checkCodePoint = (36 - (sum % 36)) % 36;
  const expectedChar = GSTIN_CHARS[checkCodePoint];
  const checksumValid = gstin[14] === expectedChar;

  return {
    valid: true,
    checksumValid,
    gstin,
    stateCode,
    stateName,
    pan,
    entityCode,
    entityType,
    registrationCount,
    error: checksumValid ? undefined : `Format valid, but check digit expected "${expectedChar}" (got "${gstin[14]}").`,
  };
}

export interface HsnEntry {
  code: string;
  type: 'HSN' | 'SAC';
  description: string;
  gstRate: number;
  category: string;
}

export const COMMON_HSN_SAC_CODES: HsnEntry[] = [
  { code: '998314', type: 'SAC', description: 'IT design and development services (Software / Web / SaaS)', gstRate: 18, category: 'IT & Software' },
  { code: '998313', type: 'SAC', description: 'IT consulting and support services', gstRate: 18, category: 'IT & Software' },
  { code: '998311', type: 'SAC', description: 'Management consulting and advisory services', gstRate: 18, category: 'Professional Services' },
  { code: '998221', type: 'SAC', description: 'Accounting, auditing and bookkeeping services', gstRate: 18, category: 'Professional Services' },
  { code: '998211', type: 'SAC', description: 'Legal advisory and representation services', gstRate: 18, category: 'Professional Services' },
  { code: '998361', type: 'SAC', description: 'Advertising and digital marketing services', gstRate: 18, category: 'Marketing' },
  { code: '996511', type: 'SAC', description: 'Road transport services of goods (GTA)', gstRate: 5, category: 'Logistics' },
  { code: '996719', type: 'SAC', description: 'Courier and parcel delivery services', gstRate: 18, category: 'Logistics' },
  { code: '997212', type: 'SAC', description: 'Rental or leasing services of commercial property', gstRate: 18, category: 'Real Estate' },
  { code: '995411', type: 'SAC', description: 'Construction services of buildings & civil works', gstRate: 18, category: 'Construction' },
  { code: '998719', type: 'SAC', description: 'Repair and maintenance of machinery & equipment', gstRate: 18, category: 'Maintenance' },
  { code: '996331', type: 'SAC', description: 'Restaurant, catering and food services', gstRate: 5, category: 'Hospitality' },
  { code: '8471', type: 'HSN', description: 'Laptops, desktops, servers and ADP machines', gstRate: 18, category: 'Electronics' },
  { code: '8517', type: 'HSN', description: 'Smartphones, routers, modems and telecom apparatus', gstRate: 18, category: 'Electronics' },
  { code: '8528', type: 'HSN', description: 'Monitors, projectors and television receivers', gstRate: 18, category: 'Electronics' },
  { code: '8443', type: 'HSN', description: 'Printers, scanners, toners and ink cartridges', gstRate: 18, category: 'Office Equipment' },
  { code: '8504', type: 'HSN', description: 'UPS, power adapters, inverters and transformers', gstRate: 18, category: 'Electricals' },
  { code: '8507', type: 'HSN', description: 'Lithium-ion & lead-acid storage batteries', gstRate: 28, category: 'Electricals' },
  { code: '8536', type: 'HSN', description: 'Electrical switches, sockets, MCBs and relays', gstRate: 18, category: 'Electricals' },
  { code: '9403', type: 'HSN', description: 'Office & home furniture (desks, tables, cabinets)', gstRate: 18, category: 'Furniture' },
  { code: '9401', type: 'HSN', description: 'Office chairs, ergonomic seating & sofas', gstRate: 18, category: 'Furniture' },
  { code: '4820', type: 'HSN', description: 'Registers, account books, notebooks and diaries', gstRate: 12, category: 'Stationery' },
  { code: '4802', type: 'HSN', description: 'A4 printing paper and uncoated writing paper', gstRate: 12, category: 'Stationery' },
  { code: '4911', type: 'HSN', description: 'Printed brochures, catalogs, labels and stickers', gstRate: 12, category: 'Printing' },
  { code: '3923', type: 'HSN', description: 'Plastic packing boxes, crates, bottles and bags', gstRate: 18, category: 'Packaging' },
  { code: '4819', type: 'HSN', description: 'Corrugated cartons, shipping boxes & paper bags', gstRate: 12, category: 'Packaging' },
  { code: '7214', type: 'HSN', description: 'Iron & steel bars, rods and TMT steel', gstRate: 18, category: 'Metals & Hardware' },
  { code: '7308', type: 'HSN', description: 'Steel structures, angles, doors, windows & frames', gstRate: 18, category: 'Metals & Hardware' },
  { code: '7318', type: 'HSN', description: 'Screws, bolts, nuts, washers and fasteners', gstRate: 18, category: 'Metals & Hardware' },
  { code: '2523', type: 'HSN', description: 'Portland cement, white cement and clinker', gstRate: 28, category: 'Building Material' },
  { code: '3208', type: 'HSN', description: 'Paints, varnishes, primers and coatings', gstRate: 18, category: 'Building Material' },
  { code: '6907', type: 'HSN', description: 'Ceramic & vitrified floor and wall tiles', gstRate: 18, category: 'Building Material' },
  { code: '5208', type: 'HSN', description: 'Woven fabrics of cotton', gstRate: 5, category: 'Textiles' },
  { code: '6109', type: 'HSN', description: 'T-shirts, singlets and knitted vests', gstRate: 5, category: 'Apparel' },
  { code: '6203', type: 'HSN', description: 'Men/boys suits, trousers and garments (>₹1000: 12%)', gstRate: 12, category: 'Apparel' },
  { code: '6403', type: 'HSN', description: 'Footwear with leather/rubber soles', gstRate: 12, category: 'Footwear' },
  { code: '3004', type: 'HSN', description: 'Medicaments & pharmaceutical formulations', gstRate: 12, category: 'Pharma' },
  { code: '9018', type: 'HSN', description: 'Medical, surgical and diagnostic instruments', gstRate: 12, category: 'Medical' },
  { code: '1006', type: 'HSN', description: 'Rice (unbranded 0%, pre-packaged labelled 5%)', gstRate: 5, category: 'Food & Agri' },
  { code: '1101', type: 'HSN', description: 'Wheat or meslin flour (pre-packaged labelled)', gstRate: 5, category: 'Food & Agri' },
  { code: '0902', type: 'HSN', description: 'Tea, green tea and blended tea', gstRate: 5, category: 'Food & Agri' },
  { code: '2106', type: 'HSN', description: 'Packaged food preparations, namkeen & mixes', gstRate: 12, category: 'FMCG' },
  { code: '3401', type: 'HSN', description: 'Soap, detergents and washing bars', gstRate: 18, category: 'FMCG' },
  { code: '3304', type: 'HSN', description: 'Cosmetics, beauty and skin care preparations', gstRate: 18, category: 'Personal Care' },
  { code: '8708', type: 'HSN', description: 'Motor vehicle spare parts and accessories', gstRate: 28, category: 'Automobile' },
  { code: '4011', type: 'HSN', description: 'New pneumatic rubber tyres', gstRate: 28, category: 'Automobile' },
  { code: '2710', type: 'HSN', description: 'Lubricating oils, grease and industrial fuels', gstRate: 18, category: 'Industrial' },
  { code: '8481', type: 'HSN', description: 'Taps, cocks, valves and pipe fittings', gstRate: 18, category: 'Plumbing' },
];

export function calculateGSTBreakdown(params: {
  amount: number;
  rate: number;
  mode: 'excluding' | 'including';
  supplyType: 'intra' | 'inter';
  cessRate?: number;
}) {
  const { amount, rate, mode, supplyType, cessRate = 0 } = params;
  const safeAmt = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const totalTaxPct = rate + cessRate;
  const taxable =
    mode === 'including' && totalTaxPct > 0
      ? safeAmt / (1 + totalTaxPct / 100)
      : safeAmt;
  const gstAmt = (taxable * rate) / 100;
  const cessAmt = (taxable * cessRate) / 100;
  const cgst = supplyType === 'intra' ? gstAmt / 2 : 0;
  const sgst = supplyType === 'intra' ? gstAmt / 2 : 0;
  const igst = supplyType === 'inter' ? gstAmt : 0;
  const total = taxable + gstAmt + cessAmt;
  const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  return {
    taxable: round(taxable),
    cgst: round(cgst),
    sgst: round(sgst),
    igst: round(igst),
    cess: round(cessAmt),
    totalTax: round(gstAmt + cessAmt),
    total: round(total),
  };
}

export function buildUpiUri(params: {
  pa: string;
  pn: string;
  am?: number;
  tn?: string;
  tr?: string;
}): string {
  const q = new URLSearchParams();
  q.set('pa', params.pa.trim());
  q.set('pn', (params.pn || 'Merchant').trim());
  if (params.am && params.am > 0) q.set('am', params.am.toFixed(2));
  q.set('cu', 'INR');
  if (params.tn) q.set('tn', params.tn);
  if (params.tr) q.set('tr', params.tr);
  return `upi://pay?${q.toString()}`;
}

export const AVAILABLE_FINANCIAL_YEARS = [
  'All Years',
  '2026-27',
  '2025-26',
  '2024-25',
  '2023-24',
  '2022-23',
  '2021-22',
  '2020-21',
  '2019-20',
  '2018-19',
  '2017-18',
];

export function formatDynamicDocNumber(
  pattern: string | undefined,
  sequence: number,
  prefixFallback: string,
  fy: string,
): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const mmm = now.toLocaleString('en-IN', { month: 'short' }).toUpperCase();
  const yyyy = String(now.getFullYear());
  const yy = yyyy.slice(2);
  const seq4 = String(sequence).padStart(4, '0');
  const seq2 = String(sequence).padStart(2, '0');
  if (!pattern || !pattern.includes('{{')) {
    const fyTag = fy && fy !== 'All Years' ? fy : getCurrentFYShort();
    return `${prefixFallback}-${fyTag}-${seq4}`;
  }
  return pattern
    .replace(/\{\{mm\}\}/gi, mm)
    .replace(/\{\{mmm\}\}/gi, mmm)
    .replace(/\{\{yyyy\}\}/gi, yyyy)
    .replace(/\{\{yy\}\}/gi, yy)
    .replace(/\{\{cyyyy\}\}/gi, yyyy)
    .replace(/\{\{cyy\}\}/gi, yy)
    .replace(/\{\{xxxx\}\}/gi, seq4)
    .replace(/\{\{xx\}\}/gi, seq2);
}

export function getCurrentFYShort(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  return m >= 3 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`;
}

export function getFinancialYearRange(fy: string): { start: number; end: number } | null {
  if (!fy || fy === 'All Years') return null;
  const [startYearStr] = fy.split('-');
  const startYear = Number(startYearStr);
  if (!Number.isFinite(startYear)) return null;
  return {
    start: new Date(startYear, 3, 1, 0, 0, 0, 0).getTime(),
    end: new Date(startYear + 1, 2, 31, 23, 59, 59, 999).getTime(),
  };
}

export interface DocKindMeta {
  kind: DocKind;
  label: string;
  shortLabel: string;
  prefix: string;
  direction: 'sale' | 'purchase' | 'other';
  affectsStock: 'out' | 'in' | 'none';
  affectsGst: boolean;
  convertibleTo: DocKind[];
  description: string;
}

export const DOC_KIND_META: Record<DocKind, DocKindMeta> = {
  tax_invoice: {
    kind: 'tax_invoice',
    label: 'Sale Invoice (Tax Invoice)',
    shortLabel: 'Sale Invoice',
    prefix: 'INV',
    direction: 'sale',
    affectsStock: 'out',
    affectsGst: true,
    convertibleTo: ['credit_note', 'delivery_challan'],
    description: 'Standard GST-compliant tax invoice with CGST/SGST or IGST',
  },
  retail_pos: {
    kind: 'retail_pos',
    label: 'Retail / Thermal POS Bill',
    shortLabel: 'Retail POS',
    prefix: 'POS',
    direction: 'sale',
    affectsStock: 'out',
    affectsGst: true,
    convertibleTo: ['tax_invoice', 'credit_note'],
    description: 'Quick B2C counter bill optimized for 80mm/58mm thermal printing',
  },
  export_invoice: {
    kind: 'export_invoice',
    label: 'Export Invoice',
    shortLabel: 'Export Invoice',
    prefix: 'EXP',
    direction: 'sale',
    affectsStock: 'out',
    affectsGst: true,
    convertibleTo: ['packing_list', 'credit_note'],
    description: 'Multi-currency international export bill with LUT/IGST option',
  },
  sez_invoice: {
    kind: 'sez_invoice',
    label: 'SEZ Invoice (Zero-Rated)',
    shortLabel: 'SEZ Invoice',
    prefix: 'SEZ',
    direction: 'sale',
    affectsStock: 'out',
    affectsGst: true,
    convertibleTo: ['credit_note'],
    description: 'Special Economic Zone zero-rated supply with LUT declaration',
  },
  quotation: {
    kind: 'quotation',
    label: 'Quotation / Estimate',
    shortLabel: 'Quotation',
    prefix: 'QTN',
    direction: 'sale',
    affectsStock: 'none',
    affectsGst: false,
    convertibleTo: ['proforma', 'sales_order', 'tax_invoice'],
    description: 'Price quote convertible to Proforma or Sale Invoice in 1 click',
  },
  proforma: {
    kind: 'proforma',
    label: 'Proforma Invoice',
    shortLabel: 'Proforma',
    prefix: 'PI',
    direction: 'sale',
    affectsStock: 'none',
    affectsGst: false,
    convertibleTo: ['tax_invoice', 'delivery_challan'],
    description: 'Advance proforma request before final tax invoice',
  },
  delivery_challan: {
    kind: 'delivery_challan',
    label: 'Delivery Challan',
    shortLabel: 'Delivery Challan',
    prefix: 'DC',
    direction: 'other',
    affectsStock: 'out',
    affectsGst: false,
    convertibleTo: ['tax_invoice'],
    description: 'Goods dispatch note for transport, approval or job work',
  },
  sales_order: {
    kind: 'sales_order',
    label: 'Sales Order',
    shortLabel: 'Sales Order',
    prefix: 'SO',
    direction: 'sale',
    affectsStock: 'none',
    affectsGst: false,
    convertibleTo: ['delivery_challan', 'tax_invoice'],
    description: 'Confirmed customer order tracking before dispatch',
  },
  credit_note: {
    kind: 'credit_note',
    label: 'Credit Note (Sales Return)',
    shortLabel: 'Credit Note',
    prefix: 'CN',
    direction: 'sale',
    affectsStock: 'in',
    affectsGst: true,
    convertibleTo: [],
    description: 'GST credit note for sales returns or rate adjustments',
  },
  job_work_out: {
    kind: 'job_work_out',
    label: 'Job Work Challan',
    shortLabel: 'Job Work',
    prefix: 'JW',
    direction: 'other',
    affectsStock: 'out',
    affectsGst: false,
    convertibleTo: ['tax_invoice'],
    description: 'Material dispatch / tracking for external job work processing',
  },
  service_request: {
    kind: 'service_request',
    label: 'Service Request / Job Card',
    shortLabel: 'Service Request',
    prefix: 'SRV',
    direction: 'other',
    affectsStock: 'none',
    affectsGst: false,
    convertibleTo: ['tax_invoice', 'quotation'],
    description: 'Customer service ticket, repair & AMC job card convertible to invoice',
  },
  packing_list: {
    kind: 'packing_list',
    label: 'Packing List',
    shortLabel: 'Packing List',
    prefix: 'PKL',
    direction: 'other',
    affectsStock: 'none',
    affectsGst: false,
    convertibleTo: ['export_invoice', 'delivery_challan'],
    description: 'Box, carton, weight and item packing manifest for shipments',
  },
  purchase_invoice: {
    kind: 'purchase_invoice',
    label: 'Purchase Invoice / Bill',
    shortLabel: 'Purchase Bill',
    prefix: 'PUR',
    direction: 'purchase',
    affectsStock: 'in',
    affectsGst: true,
    convertibleTo: ['debit_note'],
    description: 'Supplier purchase bill for Input Tax Credit (ITC) & stock inward',
  },
  purchase_order: {
    kind: 'purchase_order',
    label: 'Purchase Order',
    shortLabel: 'Purchase Order',
    prefix: 'PO',
    direction: 'purchase',
    affectsStock: 'none',
    affectsGst: false,
    convertibleTo: ['purchase_invoice'],
    description: 'Order issued to vendor, convertible to Purchase Bill on receipt',
  },
  debit_note: {
    kind: 'debit_note',
    label: 'Debit Note (Purchase Return)',
    shortLabel: 'Debit Note',
    prefix: 'DN',
    direction: 'purchase',
    affectsStock: 'out',
    affectsGst: true,
    convertibleTo: [],
    description: 'GST debit note for purchase returns or supplier short-supply',
  },
  job_work_in: {
    kind: 'job_work_in',
    label: 'Job Work Receipt',
    shortLabel: 'Job Work In',
    prefix: 'JWI',
    direction: 'purchase',
    affectsStock: 'in',
    affectsGst: false,
    convertibleTo: ['purchase_invoice'],
    description: 'Receipt of processed goods from job worker',
  },
};

export interface InvoiceTemplateInfo {
  id: InvoiceTemplateId;
  name: string;
  size: 'A4' | 'A5' | 'Thermal 80mm' | 'Thermal 58mm';
  accent: string;
  description: string;
}

export const INVOICE_TEMPLATES: InvoiceTemplateInfo[] = [
  { id: 'emerald_corporate', name: 'GoGST Emerald Corporate', size: 'A4', accent: '#049669', description: 'Signature emerald header, clean GST grid & UPI QR' },
  { id: 'navy_classic', name: 'RupeeLedger Navy Classic', size: 'A4', accent: '#1B3A5F', description: 'Deep navy corporate layout with boxed party details' },
  { id: 'tally_traditional', name: 'Tally Traditional Boxed', size: 'A4', accent: '#0f172a', description: 'Classic Indian CA-style bordered tax invoice' },
  { id: 'modern_minimal', name: 'Modern Minimalist', size: 'A4', accent: '#0b6a62', description: 'Airy modern typography with teal accents' },
  { id: 'gst_detailed', name: 'GST HSN Tax Breakup Pro', size: 'A4', accent: '#1d4ed8', description: 'Includes HSN-wise CGST/SGST/IGST summary table' },
  { id: 'compact_a5', name: 'Compact Half-Page (A5)', size: 'A5', accent: '#047857', description: 'Eco-friendly A5 landscape/portrait slip' },
  { id: 'thermal_80mm', name: 'Thermal POS Receipt (80mm)', size: 'Thermal 80mm', accent: '#111827', description: '3-inch thermal roll printer format' },
  { id: 'thermal_58mm', name: 'Thermal POS Mini (58mm)', size: 'Thermal 58mm', accent: '#111827', description: '2-inch handheld Bluetooth printer format' },
  { id: 'export_international', name: 'Export Commercial Invoice', size: 'A4', accent: '#1e3a8a', description: 'Multi-currency with exchange rate & LUT clause' },
  { id: 'sez_zero_rated', name: 'SEZ Zero-Rated Tax Invoice', size: 'A4', accent: '#0369a1', description: 'Supply to SEZ without payment of IGST declaration' },
  { id: 'royal_gold', name: 'Executive Amber & Slate', size: 'A4', accent: '#b45309', description: 'Premium gold-accented boutique invoice' },
  { id: 'clean_slate', name: 'Monochrome Clean Print', size: 'A4', accent: '#334155', description: 'Low-ink black & white laser print layout' },
  { id: 'blue_ledger', name: 'Wholesale Trader Format', size: 'A4', accent: '#2563eb', description: 'Highlights transport, LR/vehicle no, and batch/qty' },
  { id: 'teal_grid', name: 'Retail & Showroom Grid', size: 'A4', accent: '#0d9488', description: 'MRP, discount %, and savings highlight' },
  { id: 'service_pro', name: 'Consultant & SaaS Service', size: 'A4', accent: '#4f46e5', description: 'SAC-focused clean layout for agencies & freelancers' },
];

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`.trim();
}

function intToIndianWords(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'Zero';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (crore) parts.push(`${intToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(`${parts.length ? 'and ' : ''}${twoDigits(rest)}`);
  return parts.join(' ').trim();
}

export function numberToIndianWords(amount: number): string {
  const rounded = Math.round((Math.abs(amount) + Number.EPSILON) * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);
  const rupeeText = `${intToIndianWords(rupees)} Rupees`;
  if (paise > 0) return `${rupeeText} and ${twoDigits(paise)} Paise Only`;
  return `${rupeeText} Only`;
}

export function formatINR(amount: number, currency = 'INR'): string {
  const val = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  } catch {
    return `₹${val.toFixed(2)}`;
  }
}

export function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportTallyXML(docs: BusinessDocument[], companyName: string): string {
  const vouchers = docs
    .filter((d) => d.status !== 'draft' && d.status !== 'cancelled')
    .map((doc) => {
      const d = new Date(doc.date);
      const yyyymmdd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      const isPurchase = DOC_KIND_META[doc.docKind]?.direction === 'purchase';
      const vType = isPurchase ? 'Purchase' : doc.docKind === 'credit_note' ? 'Credit Note' : doc.docKind === 'debit_note' ? 'Debit Note' : 'Sales';
      const partySign = isPurchase ? 1 : -1;
      return `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
      <VOUCHER VCHTYPE="${vType}" ACTION="Create">
        <DATE>${yyyymmdd}</DATE>
        <VOUCHERTYPENAME>${vType}</VOUCHERTYPENAME>
        <VOUCHERNUMBER>${escapeXml(doc.docNumber)}</VOUCHERNUMBER>
        <PARTYLEDGERNAME>${escapeXml(doc.partyName)}</PARTYLEDGERNAME>
        <PARTYGSTIN>${escapeXml(doc.partyGstin || '')}</PARTYGSTIN>
        <NARRATION>${escapeXml(`${DOC_KIND_META[doc.docKind]?.shortLabel || vType} ${doc.docNumber}`)}</NARRATION>
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>${escapeXml(doc.partyName)}</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isPurchase ? 'No' : 'Yes'}</ISDEEMEDPOSITIVE>
          <AMOUNT>${(doc.total * partySign).toFixed(2)}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>
        <ALLLEDGERENTRIES.LIST>
          <LEDGERNAME>${isPurchase ? 'Purchase Account' : 'Sales Account'}</LEDGERNAME>
          <ISDEEMEDPOSITIVE>${isPurchase ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
          <AMOUNT>${(doc.subtotal * -partySign).toFixed(2)}</AMOUNT>
        </ALLLEDGERENTRIES.LIST>
        ${doc.cgst > 0 ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>CGST</LEDGERNAME><AMOUNT>${(doc.cgst * -partySign).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>` : ''}
        ${doc.sgst > 0 ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>SGST</LEDGERNAME><AMOUNT>${(doc.sgst * -partySign).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>` : ''}
        ${doc.igst > 0 ? `<ALLLEDGERENTRIES.LIST><LEDGERNAME>IGST</LEDGERNAME><AMOUNT>${(doc.igst * -partySign).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>` : ''}
      </VOUCHER>
    </TALLYMESSAGE>`;
    })
    .join('\n');

  return `<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escapeXml(companyName || 'RupeeLedger')}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${vouchers}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}
