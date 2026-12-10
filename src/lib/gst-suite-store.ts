import { getCurrentFYShort } from './gst-tools';
import type {
  ActivityLogEntry,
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
      showUpiQrOnInvoice: true,
      showSignatureOnInvoice: true,
      defaultLutNumber: '',
      reminderTemplate:
        'Hello {party}, gentle reminder for Invoice {docNo} of {amount} (Due: {dueDate}). Please pay via UPI: {upiId}. Thank you!',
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
          suiteSettings: { ...defaults.suiteSettings, ...(stored.suiteSettings || {}) },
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
        suiteSettings: { ...defaults.suiteSettings, ...(parsed.suiteSettings || {}) },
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
