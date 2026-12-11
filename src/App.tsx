"use client";

import { useState, useEffect, useMemo, useRef, lazy, Suspense } from "react";
import { 
  Plus, 
  ArrowUpRight, 
  ArrowDownLeft, 
  LayoutDashboard, 
  History, 
  Settings as SettingsIcon,
  FileText,
  Receipt as ExpenseIcon,
  Printer,
  Pencil,
  Trash2,
  MoreVertical,
  ChevronLeft,
  CalendarDays,
  AlertTriangle,
  Download,
  Trash,
  TrendingUp,
  CheckCircle,
  Eye,
  EyeOff,
  UserPlus,
  Loader2,
  Search,
  Moon,
  Sun,
  Boxes,
  LogOut,
  Command,
  Users,
  Package,
  ShoppingCart,
  Truck,
  CreditCard,
  Calculator,
  FolderOpen,
  ShieldCheck,
  BarChart3,
  QrCode,
  ArrowLeft
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Account, Transaction, AccountType, TransactionType, BusinessProfile, Subscription, SecuritySettings, UserProfile, Client, InventoryItem, Invoice, Expense, RecurringTemplate, Receipt } from "@/lib/types";
import { computeLedger, auditBalances } from "@/lib/balance";
import { readDeviceLedger, preserveDeviceLedger, deviceBranches } from "@/lib/device-ledger";
import { mergeById, assessCloudPayload } from "@/lib/sync-merge";
import { saveDeviceBackup, readDeviceBackups, backupStatus } from "@/lib/device-backup";
import { saveCloudBackup } from "@/lib/cloud-backup";
import { BackupRestore } from "@/components/BackupRestore";
import { supabase } from "@/lib/supabase";
// Removed Firestore imports to migrate fully to Supabase
import { AccountCard } from "@/components/AccountCard";
import { TransactionForm } from "@/components/TransactionForm";
import { CurrencyDisplay } from "@/components/CurrencyDisplay";
import { LandingPage } from "@/components/LandingPage";
import { UpgradeModal } from "@/components/UpgradeModal";
import { useRecurringScheduler } from "@/hooks/useRecurringScheduler";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format, isSameDay, parse, addDays } from "date-fns";
import { Toaster } from "@/components/ui/toaster";
import { toast } from "@/hooks/use-toast";
import { VoucherPrint } from "@/components/VoucherPrint";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useTheme } from "@/hooks/use-theme";
import { ERP_SECTIONS, ERP_SECTION_LABELS, type ErpSection } from "@/components/erp/erp-sections";
import { CommandPalette, type PaletteItem } from "@/components/shell/CommandPalette";
import { cn } from "@/lib/utils";
import { MobileTabBar } from "@/components/shell/MobileTabBar";
import { GoGstHeaderNav } from "@/components/shell/GoGstHeaderNav";
import { CashflowStrip } from "@/components/shell/CashflowStrip";
import { ReportPrint } from "@/components/ReportPrint";
import { DailyReport } from "@/components/DailyReport";
const GSTModule = lazy(() => import("@/components/gst/GSTModule").then(m => ({ default: m.GSTModule })));
const ExpenseTracker = lazy(() => import("@/components/gst/ExpenseTracker").then(m => ({ default: m.ExpenseTracker })));
const ErpHub = lazy(() => import("@/components/erp/ErpHub").then(m => ({ default: m.ErpHub })));
const GoGstDashboard = lazy(() => import("@/components/gst/GoGstDashboard").then(m => ({ default: m.GoGstDashboard })));
const DocumentWorkspace = lazy(() => import("@/components/gst/DocumentWorkspace").then(m => ({ default: m.DocumentWorkspace })));
const PartiesWorkspace = lazy(() => import("@/components/gst/PartiesWorkspace").then(m => ({ default: m.PartiesWorkspace })));
const InventoryWorkspace = lazy(() => import("@/components/gst/InventoryWorkspace").then(m => ({ default: m.InventoryWorkspace })));
const PaymentsWorkspace = lazy(() => import("@/components/gst/PaymentsWorkspace").then(m => ({ default: m.PaymentsWorkspace })));
const ReportsComplianceWorkspace = lazy(() => import("@/components/gst/ReportsComplianceWorkspace").then(m => ({ default: m.ReportsComplianceWorkspace })));
const FreeGstTools = lazy(() => import("@/components/gst/FreeGstTools").then(m => ({ default: m.FreeGstTools })));
const BusinessLettersAndDrive = lazy(() => import("@/components/gst/BusinessLettersAndDrive").then(m => ({ default: m.BusinessLettersAndDrive })));
const TeamAndAuditWorkspace = lazy(() => import("@/components/gst/TeamAndAuditWorkspace").then(m => ({ default: m.TeamAndAuditWorkspace })));
const GoGstSettingsCenter = lazy(() => import("@/components/gst/GoGstSettingsCenter").then(m => ({ default: m.GoGstSettingsCenter })));
import { AVAILABLE_FINANCIAL_YEARS, DOC_KIND_META, validateGSTIN } from "@/lib/gst-tools";
import { generateQrDataUrl } from "@/lib/qr";
import {
  appendActivityLog,
  appendLoginLog,
  createDefaultSuiteState,
  hasStaffPermission,
  isWithinStaffAccessWindow,
  loadSuiteState,
  saveSuiteState,
} from "@/lib/gst-suite-store";
import type { ActivityLogEntry, DocKind, GstSuiteState, PermissionModule, StaffAccount } from "@/lib/gst-suite-types";

/** How many days of local auto-backup to keep on this device. */
const LOCAL_BACKUP_SLOTS = 3;
const LOCAL_BACKUP_SLOTS_KEY = "rupee_ledger_auto_backup_slots";
/** When the last cloud snapshot succeeded, and why the last one failed. */
const CLOUD_BACKUP_AT_KEY = "rupee_ledger_cloud_backup_at";
const CLOUD_BACKUP_ERROR_KEY = "rupee_ledger_cloud_backup_error";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

async function hashPin(pin: string, userId: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin + "_rupee_ledger_salt_" + userId);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

async function migrateSecuritySettings(sec: SecuritySettings, userId: string): Promise<SecuritySettings> {
  if (sec.pinCode && sec.pinCode.length === 4 && !sec.hashedPinCode) {
    try {
      const hash = await hashPin(sec.pinCode, userId);
      return {
        ...sec,
        pinCode: "",
        hashedPinCode: hash
      };
    } catch (err) {
      console.error("Failed to migrate security PIN:", err);
    }
  }
  return sec;
}


async function getAuthToken(): Promise<string | null> {
  const customToken = localStorage.getItem("rupee_ledger_token");
  if (customToken) return customToken;
  try {
    const session = (await supabase.auth.getSession()).data.session;
    return session?.access_token || null;
  } catch (e) {
    return null;
  }
}

async function pushSyncToCloud(
    userId: string,
    accountsList: Account[],
    transactionsList: Transaction[],
    businessProfile?: BusinessProfile,
    subscription?: Subscription,
    securitySettings?: SecuritySettings,
    clients?: Client[],
    inventory?: InventoryItem[],
    invoices?: Invoice[],
    expenses?: Expense[],
    recurringTemplates?: RecurringTemplate[],
    receipts?: Receipt[],
    deletions?: { deletedAccountIds?: string[]; deletedTransactionIds?: string[] },
) {
  try {
    // The server route is the only writer. It authenticates the caller, checks
    // ownership and uses the service-role key, so it works for every login type
    // -- including phone/WhatsApp/email OTP users, who have no Supabase session
    // and therefore cannot satisfy row level security from the browser.
    const token = await getAuthToken();
    const res = await fetch('/api/ledger/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify({
        userId: userId + "_" + (typeof window !== "undefined" ? (new URLSearchParams(window.location.search).get("branch") || "hq") : "hq"),
        accounts: accountsList,
        transactions: transactionsList,
        businessProfile,
        subscription,
        securitySettings,
        clients,
        inventory,
        invoices,
        expenses,
        recurringTemplates,
        receipts,
        ...deletions,
        action: 'push'
      })
    });
    if (!res.ok) {
      // Surface the failure instead of logging and returning as if it worked --
      // a swallowed error here is why broken cloud sync went unnoticed.
      const detail = await res.text().catch(() => '');
      throw new Error(`Cloud sync failed (${res.status}). ${detail}`.trim());
    }

    const body = await res.json().catch(() => null);
    if (body?.isOfflineFallback) {
      throw new Error('Cloud sync is not configured on the server; data was saved locally only.');
    }
  } catch (err) {
    console.error("Cloud sync error:", err);
    throw err;
  }
}


export const getDerivedTier = (sub: Subscription): "FREE" | "MONTHLY" | "YEARLY" => {
  if (sub.tier) return sub.tier;
  if (!sub.licenseKey || sub.licenseKey === "FREE-TRIAL" || sub.plan.includes("Free")) return "FREE";
  if (sub.plan.toLowerCase().includes("annual") || sub.price.toLowerCase().includes("year")) return "YEARLY";
  return "MONTHLY";
};

const APP_TABS = [
  "dashboard",
  "gst_sales",
  "gst_purchase",
  "gst_other",
  "gst_parties",
  "gst_inventory",
  "gst_payments",
  "expenses",
  "gst_reports",
  "gst_tools",
  "gst_letters",
  "gst_team",
  "ledger",
  "analytics",
  "gst",
  "erp",
  "settings",
] as const;
type AppTab = (typeof APP_TABS)[number];

function readTabFromUrl(): AppTab {
  if (typeof window === "undefined") return "dashboard";
  const t = new URLSearchParams(window.location.search).get("tab");
  return (APP_TABS as readonly string[]).includes(t || "") ? (t as AppTab) : "dashboard";
}

function readErpSectionFromUrl(): ErpSection {
  if (typeof window === "undefined") return "products";
  const s = new URLSearchParams(window.location.search).get("erp");
  return (ERP_SECTIONS as readonly string[]).includes(s || "") ? (s as ErpSection) : "products";
}

function writeUrlParams(params: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(params)) {
    if (v === null) url.searchParams.delete(k);
    else url.searchParams.set(k, v);
  }
  if (url.href !== window.location.href) window.history.pushState(null, "", url);
}

const NAV_GROUPS: {
  label: string;
  items: { label: string; tab: AppTab | null; icon: React.ComponentType<{ className?: string }>; keywords?: string; perm?: PermissionModule }[];
}[] = [
  {
    label: "GST Billing & Suite",
    items: [
      { label: "Dashboard", tab: "dashboard", icon: LayoutDashboard, keywords: "home dashboard analytics quick links", perm: "dashboard" },
      { label: "Sale Invoice & Docs", tab: "gst_sales", icon: FileText, keywords: "sale invoice quotation proforma export sez credit note", perm: "sale" },
      { label: "Purchase & AI Import", tab: "gst_purchase", icon: ShoppingCart, keywords: "purchase bill order debit note ai import", perm: "purchase" },
      { label: "Challans & Job Work", tab: "gst_other", icon: Truck, keywords: "delivery challan job work packing list", perm: "sale" },
      { label: "Customers / Vendors", tab: "gst_parties", icon: Users, keywords: "customer vendor gstin party credit limit", perm: "customer" },
      { label: "Products & BOM", tab: "gst_inventory", icon: Package, keywords: "product stock batch serial bom barcode price list", perm: "product" },
      { label: "Payments & Cheques", tab: "gst_payments", icon: CreditCard, keywords: "payment receipt advance reminder cheque", perm: "payment" },
      { label: "Expense / Income", tab: "expenses", icon: ExpenseIcon, keywords: "spend purchases vendor categories gst expenses income", perm: "expense" },
    ],
  },
  {
    label: "Compliance & Team",
    items: [
      { label: "GSTR & Tally Reports", tab: "gst_reports", icon: BarChart3, keywords: "gstr1 gstr2b gstr3b hsn pnl tally xml", perm: "report" },
      { label: "Free GST Tools", tab: "gst_tools", icon: Calculator, keywords: "gst calculator gstin lookup hsn finder", perm: "report" },
      { label: "Letters & Go Drive", tab: "gst_letters", icon: FolderOpen, keywords: "business letter bank noc go drive income", perm: "sale" },
      { label: "Staff & Audit Logs", tab: "gst_team", icon: ShieldCheck, keywords: "staff user id permissions activity log login log upi", perm: "settings" },
    ],
  },
  {
    label: "Khata & ERP",
    items: [
      { label: "Ledgers (Khata)", tab: "ledger", icon: History, keywords: "accounts statement khata", perm: "dashboard" },
      { label: "Cash flow", tab: "analytics", icon: TrendingUp, keywords: "analytics charts income expense", perm: "report" },
      { label: "Daily report", tab: null, icon: CalendarDays, keywords: "day book print", perm: "report" },
      { label: "Classic GST View", tab: "gst", icon: QrCode, keywords: "legacy gst module", perm: "sale" },
      { label: "Stock & orders (Cloud)", tab: "erp", icon: Boxes, keywords: "erp inventory purchase sales products", perm: "product" },
    ],
  },
];

const TAB_TITLES: Record<AppTab, string> = {
  dashboard: "Dashboard",
  gst_sales: "Sale Invoice & Sales Docs",
  gst_purchase: "Purchase & AI Import",
  gst_other: "Delivery Challans & Job Work",
  gst_parties: "Customers & Vendors",
  gst_inventory: "Products, Batch & BOM",
  gst_payments: "Payments & Cheques",
  expenses: "Expenses & Income",
  gst_reports: "GST Returns & Tally Reports",
  gst_tools: "Free GST Tools",
  gst_letters: "Business Letters & Go Drive",
  gst_team: "Staff Permissions & Audit Logs",
  ledger: "Ledgers",
  analytics: "Cash flow",
  gst: "Classic GST & invoices",
  erp: "Stock & orders",
  settings: "Settings",
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function ModuleLoading() {
  return (
    <div className="flex items-center justify-center py-24 text-muted-foreground gap-3" role="status">
      <Loader2 className="h-5 w-5 animate-spin" />
      <span className="text-sm">Opening module…</span>
    </div>
  );
}

export default function RupeeLedger() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [recurringTemplates, setRecurringTemplates] = useState<RecurringTemplate[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  // The open screen lives in the URL (?tab=), so a refresh, the back button or a
  // shared link lands on the same screen instead of always resetting to the dashboard.
  const [activeTab, setActiveTabState] = useState<AppTab>(readTabFromUrl);
  const [erpSection, setErpSectionState] = useState<ErpSection>(readErpSectionFromUrl);
  const setActiveTab = (tab: AppTab) => {
    setActiveTabState(tab);
    writeUrlParams({ tab: tab === "dashboard" ? null : tab, erp: tab === "erp" ? erpSection : null });
  };
  const setErpSection = (section: ErpSection) => {
    setErpSectionState(section);
    writeUrlParams({ erp: section });
  };
  useEffect(() => {
    const onPop = () => {
      setActiveTabState(readTabFromUrl());
      setErpSectionState(readErpSectionFromUrl());
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const theme = useTheme();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [quickCreateRequest, setQuickCreateRequest] = useState<{ kind: DocKind; nonce: number } | null>(null);
  const triggerQuickCreateDoc = (kind: DocKind) => {
    const dir = DOC_KIND_META[kind].direction;
    const targetTab: AppTab = dir === "purchase" ? "gst_purchase" : dir === "other" ? "gst_other" : "gst_sales";
    setActiveTab(targetTab);
    setQuickCreateRequest({ kind, nonce: Date.now() });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((o) => !o);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        const docMap: Record<string, DocKind> = {
          s: "tax_invoice", p: "purchase_invoice", q: "quotation", d: "delivery_challan",
          f: "proforma", u: "purchase_order", o: "sales_order", j: "job_work_out",
          r: "credit_note", b: "debit_note", t: "service_request",
        };
        if (docMap[k]) { e.preventDefault(); triggerQuickCreateDoc(docMap[k]); return; }
        const navMap: Record<string, AppTab> = {
          h: "dashboard", c: "gst_parties", i: "gst_inventory", e: "expenses", a: "gst_payments", l: "ledger",
        };
        if (navMap[k]) { e.preventDefault(); setActiveTab(navMap[k]); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [ledgerStartDate, setLedgerStartDate] = useState("");
  const [ledgerEndDate, setLedgerEndDate] = useState("");
  const [analyticsAccountId, setAnalyticsAccountId] = useState<string>("all");
  
  // Modals state
  const [isNewAccountOpen, setIsNewAccountOpen] = useState(false);
  const [newAccountContext, setNewAccountContext] = useState<'buyer' | 'company'>('company');
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accountToDelete, setAccountToDelete] = useState<string | null>(null);
  const [selectedVoucher, setSelectedVoucher] = useState<{t: Transaction, a: Account} | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<{t: Transaction, a: Account} | null>(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isDailyReportOpen, setIsDailyReportOpen] = useState(false);
  const [isNewInvoiceOpen, setIsNewInvoiceOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [transactionToDelete, setTransactionToDelete] = useState<string | null>(null);
  const [isClearDataAlertOpen, setIsClearDataAlertOpen] = useState(false);
  const [boughtKey, setBoughtKey] = useState<{ key: string, duration: string } | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useRecurringScheduler(recurringTemplates, setRecurringTemplates, invoices, setInvoices, isLoaded);
  const [dailyReportDateInput, setDailyReportDateInput] = useState<string>(
    format(new Date(), "dd-MM-yyyy")
  );

  const dailyReportDate = useMemo(() => {
    const parsed = parse(dailyReportDateInput, "dd-MM-yyyy", new Date());
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [dailyReportDateInput]);

  const [dailyReportMode, setDailyReportMode] = useState<"daily" | "monthly">("daily");
  const [dailyReportMonth, setDailyReportMonth] = useState<number>(new Date().getMonth());
  const [dailyReportYear, setDailyReportYear] = useState<number>(new Date().getFullYear());

  const [activeBranchId] = useState<string>(() => {
    return new URLSearchParams(window.location.search).get("branch") || "hq";
  });

  const handleBranchChange = (branchId: string) => {
    if (branchId !== activeBranchId) {
      window.location.href = `/?branch=${branchId}`;
    }
  };

  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>({
    companyName: "",
    address: "",
    gstin: "",
    phone: "",
    printFooter: ""
  });

  const getDeviceId = (): string => {
    let devId = localStorage.getItem("rupee_ledger_device_id");
    if (!devId) {
      devId = "device_" + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      localStorage.setItem("rupee_ledger_device_id", devId);
    }
    return devId;
  };

  const [subscription, setSubscription] = useState<Subscription>({
    status: "active",
    plan: "Free Trial (7 Days)",
    price: "₹199 / month",
    renewalDate: format(addDays(new Date(), 7), "dd-MM-yyyy"),
    licenseKey: "FREE-TRIAL",
    purchasedAt: Date.now()
  });

  const getRemainingDays = (sub: Subscription | null | undefined): number => {
    if (!sub || !sub.renewalDate) return 0;
    try {
      const parsedDate = parse(sub.renewalDate, "dd-MM-yyyy", new Date());
      const diffTime = parsedDate.getTime() - new Date().getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays > 0 ? diffDays : 0;
    } catch {
      return 0;
    }
  };

  const getMergedSubscription = (cloudSub: Subscription | null | undefined): Subscription => {
    const initialSubscription: Subscription = {
      status: "active",
      plan: "Free Trial (7 Days)",
      price: "₹199 / month",
      renewalDate: format(addDays(new Date(), 7), "dd-MM-yyyy"),
      licenseKey: "FREE-TRIAL",
      purchasedAt: Date.now()
    };

    let localSub: Subscription | null = null;
    try {
      const savedSub = localStorage.getItem("rupee_ledger_subscription");
      if (savedSub) {
        localSub = JSON.parse(savedSub);
      }
    } catch (e) {
      console.error("Error parsing local subscription", e);
    }

    const cloudDays = getRemainingDays(cloudSub);
    const localDays = getRemainingDays(localSub);

    const hasLocalActiveKey = localSub && localSub.licenseKey && localSub.licenseKey !== "FREE-TRIAL" && localDays > 0;
    const hasCloudActiveKey = cloudSub && cloudSub.licenseKey && cloudSub.licenseKey !== "FREE-TRIAL" && cloudDays > 0;

    if (hasLocalActiveKey) {
      if (!hasCloudActiveKey || localDays > cloudDays) {
        console.log(`[SUBSCRIPTION] Merging local license key ${localSub!.licenseKey} (${localDays} days) over cloud subscription.`);
        return {
          ...initialSubscription,
          ...cloudSub,
          licenseKey: localSub!.licenseKey,
          renewalDate: localSub!.renewalDate,
          plan: localSub!.plan,
          price: localSub!.price,
          purchasedAt: localSub!.purchasedAt || Date.now(),
          status: "active"
        };
      }
    }

    if (cloudSub) {
      const s = { ...initialSubscription, ...cloudSub };
      if (s.price === '₹500 / month' || s.price === '₹500/month') s.price = '₹199 / month';
      if (s.price === '₹5,000 / year' || s.price === '₹5000 / year') s.price = '₹1,999 / year';
      return s;
    }
    return initialSubscription;
  };

  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
    pinEnabled: false,
    pinCode: ""
  });

  // Authentication States
  const [user, setUser] = useState<UserProfile | null>(null);
  const [showLanding, setShowLanding] = useState(false);
  const [showLogin, setShowLogin] = useState(true);
  const [loginTab, setLoginTab] = useState<"google" | "phone" | "email" | "whatsapp" | "userid">("phone");
  const [staffUserIdInput, setStaffUserIdInput] = useState("");
  const [staffPasswordInput, setStaffPasswordInput] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);
  const [activeStaff, setActiveStaff] = useState<StaffAccount | null>(null);
  const [suiteState, setSuiteState] = useState<GstSuiteState>(createDefaultSuiteState);
  const [suiteLoaded, setSuiteLoaded] = useState(false);
  const [settingsPanelMode, setSettingsPanelMode] = useState<"gogst" | "system">("gogst");
  const [phoneInput, setPhoneInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState("");

  // WhatsApp OTP states
  const [whatsappInput, setWhatsappInput] = useState("");
  const [whatsappOtpInput, setWhatsappOtpInput] = useState("");
  const [whatsappOtpSent, setWhatsappOtpSent] = useState(false);
  const [whatsappOtpLoading, setWhatsappOtpLoading] = useState(false);
  const [whatsappGeneratedOtp, setWhatsappGeneratedOtp] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [cloudBackupEnabled, setCloudBackupEnabled] = useState(true);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupRevision, setBackupRevision] = useState(0);
  const backupInFlight = useRef(false);
  const lastCloudPayload = useRef('');
  const backupScope = `${user?.id || 'guest_local'}_${activeBranchId}`;
  const cloudBackupAtKey = `${CLOUD_BACKUP_AT_KEY}_${backupScope}`;
  const cloudBackupErrorKey = `${CLOUD_BACKUP_ERROR_KEY}_${backupScope}`;
  /** Days of local auto-backup held in this browser, shown in Settings. */
  const [localBackupSlotCount, setLocalBackupSlotCount] = useState(() => {
    // Read once on mount so Settings is accurate before today's backup runs.
    try {
      const slots = JSON.parse(localStorage.getItem(LOCAL_BACKUP_SLOTS_KEY) || "[]");
      return Array.isArray(slots) ? slots.length : 0;
    } catch {
      return 0;
    }
  });
  const [wasenderApiKey, setWasenderApiKey] = useState(() => {
    return localStorage.getItem("rupee_ledger_wasender_api_key") || "";
  });
  // Email OTP login states
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpInput, setEmailOtpInput] = useState("");
  const [emailOtpLoading, setEmailOtpLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Guest upgrade modal states
  const [showGuestUpgradeModal, setShowGuestUpgradeModal] = useState(false);
  const [guestUpgradeEmail, setGuestUpgradeEmail] = useState("");
  const [guestUpgradeOtpSent, setGuestUpgradeOtpSent] = useState(false);
  const [guestUpgradeOtp, setGuestUpgradeOtp] = useState("");
  const [guestUpgradeDevOtp, setGuestUpgradeDevOtp] = useState("");
  const [guestUpgradeLoading, setGuestUpgradeLoading] = useState(false);
  const [emailLoginMode, setEmailLoginMode] = useState<"otp" | "password">("otp");

  const [isLocked, setIsLocked] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeFeatureName, setUpgradeFeatureName] = useState("");
  const [upgradeRequiredTier, setUpgradeRequiredTier] = useState<"MONTHLY" | "YEARLY">("MONTHLY");

  const handleFeatureAccess = (featureName: string, requiredTier: "MONTHLY" | "YEARLY", onAllow: () => void) => {
    const tier = getDerivedTier(subscription);
    
    if (requiredTier === "YEARLY" && tier !== "YEARLY") {
      setUpgradeFeatureName(featureName);
      setUpgradeRequiredTier("YEARLY");
      setUpgradeModalOpen(true);
      return;
    }
    
    if (requiredTier === "MONTHLY" && tier === "FREE") {
      setUpgradeFeatureName(featureName);
      setUpgradeRequiredTier("MONTHLY");
      setUpgradeModalOpen(true);
      return;
    }
    
    onAllow();
  };

  // Reseller / Key Generation States
  const [vendorKeyDuration, setVendorKeyDuration] = useState<"monthly" | "annual">("annual");
  const [generatedKeysList, setGeneratedKeysList] = useState<{key: string; duration: string; createdAt: number; status: string}[]>([]);
  const [isGeneratingKey, setIsGeneratingKey] = useState(false);

  // Owner Authorization Settings
  const OWNER_EMAILS = useMemo(() => [
    "rockyashok7313@gmail.com",
    "ak@rupeeledger.com",
    "admin@rupeeledger.com"
  ], []);

  const isOwner = useMemo(() => {
    return !!(user && user.authMethod !== 'guest' && user.email && 
      OWNER_EMAILS.includes(user.email.toLowerCase()));
  }, [user, OWNER_EMAILS]);

  const loadLocalStorageData = async (guestUserId: string = "guest_local") => {
    let savedAccounts = localStorage.getItem(`rupee_ledger_accounts_${guestUserId}_${activeBranchId}`);
    if (!savedAccounts && activeBranchId === "hq") savedAccounts = localStorage.getItem(`rupee_ledger_accounts_${guestUserId}`);
    
    let savedTransactions = localStorage.getItem(`rupee_ledger_transactions_${guestUserId}_${activeBranchId}`);
    if (!savedTransactions && activeBranchId === "hq") savedTransactions = localStorage.getItem(`rupee_ledger_transactions_${guestUserId}`);
    
    // Backward compatibility fallback for completely old local guest keys
    if (!savedAccounts && guestUserId === "guest_local" && activeBranchId === "hq") {
      savedAccounts = localStorage.getItem("rupee_ledger_accounts");
    }
    if (!savedTransactions && guestUserId === "guest_local" && activeBranchId === "hq") {
      savedTransactions = localStorage.getItem("rupee_ledger_transactions");
    }

    const safeParse = <T,>(raw: string | null, fallback: T): T => {
      if (!raw || raw === "undefined" || raw === "null") return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    };

    setAccounts(safeParse(savedAccounts, []));
    setTransactions(safeParse(savedTransactions, []));

    let savedClients = localStorage.getItem(`rupee_ledger_clients_${guestUserId}_${activeBranchId}`);
    if (!savedClients && activeBranchId === "hq") savedClients = localStorage.getItem(`rupee_ledger_clients_${guestUserId}`);
    let savedInventory = localStorage.getItem(`rupee_ledger_inventory_${guestUserId}_${activeBranchId}`);
    if (!savedInventory && activeBranchId === "hq") savedInventory = localStorage.getItem(`rupee_ledger_inventory_${guestUserId}`);
    let savedInvoices = localStorage.getItem(`rupee_ledger_invoices_${guestUserId}_${activeBranchId}`);
    if (!savedInvoices && activeBranchId === "hq") savedInvoices = localStorage.getItem(`rupee_ledger_invoices_${guestUserId}`);
    let savedExpenses = localStorage.getItem(`rupee_ledger_expenses_${guestUserId}_${activeBranchId}`);
    if (!savedExpenses && activeBranchId === "hq") savedExpenses = localStorage.getItem(`rupee_ledger_expenses_${guestUserId}`);
    let savedRecurring = localStorage.getItem(`rupee_ledger_recurring_${guestUserId}_${activeBranchId}`);
    if (!savedRecurring && activeBranchId === "hq") savedRecurring = localStorage.getItem(`rupee_ledger_recurring_${guestUserId}`);
    let savedReceipts = localStorage.getItem(`rupee_ledger_receipts_${guestUserId}_${activeBranchId}`);
    if (!savedReceipts && activeBranchId === "hq") savedReceipts = localStorage.getItem(`rupee_ledger_receipts_${guestUserId}`);

    setClients(safeParse(savedClients, []));
    setInventory(safeParse(savedInventory, []));
    setInvoices(safeParse(savedInvoices, []));
    setExpenses(safeParse(savedExpenses, []));
    setRecurringTemplates(safeParse(savedRecurring, []));
    setReceipts(safeParse(savedReceipts, []));

    const savedCloudBackup = localStorage.getItem("rupee_ledger_cloud_backup_enabled");
    if (savedCloudBackup !== null) {
      setCloudBackupEnabled(safeParse(savedCloudBackup, true));
    }

    const savedProfile = localStorage.getItem("rupee_ledger_business_profile");
    const parsedProfile = safeParse<BusinessProfile | null>(savedProfile, null);
    if (parsedProfile && typeof parsedProfile === "object") {
      setBusinessProfile(parsedProfile);
    }

    const savedSub = localStorage.getItem("rupee_ledger_subscription");
    const parsedSub = safeParse<Subscription | null>(savedSub, null);
    if (parsedSub && typeof parsedSub === "object") {
      if (parsedSub.price === '₹500 / month' || parsedSub.price === '₹500/month') parsedSub.price = '₹199 / month';
      if (parsedSub.price === '₹5,000 / year' || parsedSub.price === '₹5000 / year') parsedSub.price = '₹1,999 / year';
      setSubscription(parsedSub);
    }

    const savedSecurity = localStorage.getItem("rupee_ledger_security");
    const parsedSec = safeParse<SecuritySettings | null>(savedSecurity, null);
    if (parsedSec && typeof parsedSec === "object") {
      const migrated = await migrateSecuritySettings(parsedSec, guestUserId);
      setSecuritySettings(migrated);
      if (migrated.pinEnabled && (migrated.hashedPinCode || migrated.pinCode)) {
        setIsLocked(true);
      }
    }
  };


  /**
   * Radix sets `pointer-events: none` on <body> while a modal is open and clears
   * it on close. When a dialog's close coincides with a state update that
   * unmounts it -- editing or deleting a transaction re-renders the whole tree
   * via recalculateData -- that cleanup can be skipped, and the app is left
   * looking normal but entirely unclickable until a reload.
   *
   * The setTimeout wrappers around setEditingTransaction(null) and
   * setTransactionToDelete(null) were an attempt to dodge this by delaying the
   * close; a delay only narrows the window rather than closing it. This watches
   * the style attribute instead and restores pointer events once no modal is
   * actually open, which is correct regardless of ordering.
   */
  useEffect(() => {
    const OPEN_MODAL = '[data-state="open"][role="dialog"], [data-state="open"][role="alertdialog"]';

    const restoreIfNoModalOpen = () => {
      if (document.body.style.pointerEvents !== 'none') return;
      if (document.querySelector(OPEN_MODAL)) return; // a modal legitimately owns input
      document.body.style.removeProperty('pointer-events');
    };

    const observer = new MutationObserver(restoreIfNoModalOpen);
    observer.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    observer.observe(document.body, { childList: true, subtree: true });
    restoreIfNoModalOpen();

    return () => observer.disconnect();
  }, []);

  /**
   * Repair balances that disagree with the transactions.
   *
   * Balances are derived, but they are also cached on the account and on each
   * row. Every load path -- local storage, a server pull, a restored backup --
   * previously set them straight from whatever was stored, so a balance written
   * while the client held an incomplete set of transactions stayed wrong until
   * the next edit happened to recompute it.
   *
   * This runs after any load and quietly puts them right. It settles in one
   * pass: once recomputed, nothing disagrees and the effect returns early.
   */
  useEffect(() => {
    if (!isLoaded || accounts.length === 0) return;

    const drift = auditBalances(accounts, transactions);
    const { accounts: fixedAccounts, transactions: fixedTransactions } =
      computeLedger(accounts, transactions);

    // computeLedger reorders, so compare by id rather than by position.
    const runningBefore = new Map(transactions.map(t => [t.id, t.balanceAfter]));
    const runningChanged = fixedTransactions.some(t => runningBefore.get(t.id) !== t.balanceAfter);

    if (drift.length === 0 && !runningChanged) return;

    if (drift.length > 0) {
      console.warn('[BALANCE] stored balances disagreed with the ledger; recomputed from entries', drift);
    }
    setAccounts(fixedAccounts);
    setTransactions(fixedTransactions);
  }, [isLoaded, accounts, transactions]);

  /**
   * Daily auto-backup.
   *
   * Runs once a day and writes two copies:
   *
   *  - localStorage, rotating over LOCAL_BACKUP_SLOTS days. The previous code
   *    kept a single slot, so the moment a bad day was written the only copy of
   *    the good data was already gone. Rotating means a problem spotted a day
   *    or two late is still recoverable.
   *  - the server, via /api/ledger/backup, which keeps a dated snapshot per
   *    day. That is the copy that survives a cleared browser or a dead PC, and
   *    it is what lets a restore pick a date instead of taking whatever the
   *    last local write happened to be.
   *
   * A cloud failure is recorded rather than swallowed, so Settings can say when
   * the last good snapshot actually was.
   */
  useEffect(() => {
    if (!isLoaded || ![accounts, transactions, clients, inventory, invoices, expenses, recurringTemplates, receipts].some(rows => rows.length)) return;
    const today = new Date().toDateString();
    const localDateKey = `rupee_ledger_last_auto_backup_date_${backupScope}`;
    const slotsKey = `${LOCAL_BACKUP_SLOTS_KEY}_${backupScope}`;
    const backupData = {
      accounts, transactions, clients, inventory, invoices, expenses,
      recurringTemplates, receipts, businessProfile,
    };
    const serialized = JSON.stringify(backupData);
    let localStopped = false;
    void saveDeviceBackup(slotsKey, today, serialized, LOCAL_BACKUP_SLOTS).then(count => {
      backupStatus(localDateKey, today);
      if (!localStopped) setLocalBackupSlotCount(count);
    }).catch(() => {
      if (!localStopped) toast({ title: 'Device backup unavailable', description: 'Download a backup file for a device copy. Cloud backup runs separately; check its status in Settings.', variant: 'destructive' });
    });
    if (!user || user.authMethod === 'guest' || !cloudBackupEnabled) return () => { localStopped = true; };
    let stopped = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    const signature = backupScope + serialized;
    const run = async () => {
      if (stopped || lastCloudPayload.current === signature) return;
      if (backupInFlight.current) { timer = setTimeout(run, 5000); return; }
      backupInFlight.current = true;
      setBackupBusy(true);
      try {
        const saved = await saveCloudBackup(backupScope, await getAuthToken(), backupData);
        backupStatus(cloudBackupAtKey, saved.created_at || new Date().toISOString());
        backupStatus(cloudBackupErrorKey, null);
        lastCloudPayload.current = signature;
        if (!stopped) setBackupRevision(v => v + 1);
      } catch (cause) {
        backupStatus(cloudBackupErrorKey, cause instanceof Error ? cause.message : 'Cloud backup failed. Retry Backup Now.');
        if (!stopped) {
          setBackupRevision(v => v + 1);
          if (++attempts < 3) timer = setTimeout(run, attempts * 30000);
        }
      } finally { backupInFlight.current = false; setBackupBusy(false); }
    };
    const online = () => { attempts = 0; clearTimeout(timer); void run(); };
    timer = setTimeout(run, 5000);
    window.addEventListener('online', online);
    return () => { localStopped = true; stopped = true; clearTimeout(timer); window.removeEventListener('online', online); };
  }, [accounts, transactions, clients, inventory, invoices, expenses, recurringTemplates, receipts, businessProfile, isLoaded, user?.id, user?.authMethod, cloudBackupEnabled, activeBranchId]);

  useEffect(() => {
    // 1. Setup Auth Observer
    const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const supabaseUser = session?.user;
      if (supabaseUser) {
        toast({ title: "Syncing with cloud...", description: "Fetching ledger database." });
        try {
          // Fetch user data via Supabase sync API route
          let shouldLock = false;
          let fetchedAccounts: Account[] = [];
          let fetchedTxs: Transaction[] = [];
          let syncData: any = null;
          if (!syncData) {
              const token = session.access_token;
              const syncRes = await fetch('/api/ledger/sync', {
                method: 'POST',
                headers: { 
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ userId: supabaseUser.id + '_' + (typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('branch') || 'hq') : 'hq'), action: 'pull' })
              });
              if (syncRes.ok) {
                syncData = await syncRes.json();
              }
          }

          if (syncData) {
            if (syncData.isOfflineFallback) {
              await loadLocalStorageData(supabaseUser.id);
            } else {
              if (syncData.exists) {
                if (syncData.businessProfile) setBusinessProfile(syncData.businessProfile);
                
                const mergedSub = getMergedSubscription(syncData.subscription);
                setSubscription(mergedSub);

                // If local active key was merged and is not yet updated in Supabase, push it
                if (mergedSub.licenseKey !== "FREE-TRIAL" && (!syncData.subscription || syncData.subscription.licenseKey !== mergedSub.licenseKey)) {
                  console.log("[SUBSCRIPTION] Local active key merged. Pushing updated subscription to Supabase.");
                  try {
                    await pushSyncToCloud(
                      supabaseUser.id,
                      syncData.accounts || [],
                      syncData.transactions || [],
                      syncData.businessProfile || businessProfile,
                      mergedSub,
                      syncData.securitySettings || securitySettings,
                      syncData.clients || clients,
                      syncData.inventory || inventory,
                      syncData.invoices || invoices,
                      syncData.expenses || expenses,
                      syncData.recurringTemplates || recurringTemplates,
                      syncData.receipts || receipts
                    );
                  } catch (e) {
                    console.error("Failed to push merged subscription to Supabase", e);
                  }
                }

                if (syncData.securitySettings) {
                  const migrated = await migrateSecuritySettings(syncData.securitySettings, supabaseUser.id);
                  setSecuritySettings(migrated);
                  if (migrated.pinEnabled && (migrated.hashedPinCode || migrated.pinCode)) {
                    shouldLock = true;
                  }
                }
                fetchedAccounts = syncData.accounts || [];
                fetchedTxs = syncData.transactions || [];
                if (syncData.clients) setClients(syncData.clients);
                if (syncData.inventory) setInventory(syncData.inventory);
                if (syncData.invoices) setInvoices(syncData.invoices);
                if (syncData.expenses) setExpenses(syncData.expenses);
                if (syncData.recurringTemplates) setRecurringTemplates(syncData.recurringTemplates);
                if (syncData.receipts) setReceipts(syncData.receipts);
              } else {
                const mergedSub = getMergedSubscription(null);
                setSubscription(mergedSub);
                await pushSyncToCloud(
                  supabaseUser.id,
                  [],
                  [],
                  businessProfile,
                  mergedSub,
                  securitySettings,
                  clients, inventory, invoices, expenses, recurringTemplates, receipts
                );
              }
            }
          } else {
            await loadLocalStorageData(supabaseUser.id);
          }

          // Auto-migration check: If cloud database is empty, check for local data
          if (fetchedAccounts.length === 0 && fetchedTxs.length === 0) {
            const ownDevice = readDeviceLedger(localStorage, supabaseUser.id, activeBranchId);
            const guestAccs = JSON.stringify(ownDevice.accounts);
            const guestTxs = JSON.stringify(ownDevice.transactions);
            
            if (guestAccs || guestTxs) {
              const parsedAccs: Account[] = guestAccs ? JSON.parse(guestAccs) : [];
              const parsedTxs: Transaction[] = guestTxs ? JSON.parse(guestTxs) : [];
              if (parsedAccs.length > 0 || parsedTxs.length > 0) {
                toast({ 
                  title: "Migrating Local Data", 
                  description: `Uploading ${parsedAccs.length} accounts and ${parsedTxs.length} transactions to cloud storage.` 
                });
                await pushSyncToCloud(supabaseUser.id, parsedAccs, parsedTxs, businessProfile, subscription, securitySettings, clients, inventory, invoices, expenses, recurringTemplates, receipts);
                fetchedAccounts = parsedAccs;
                fetchedTxs = parsedTxs;
              }
            }
          }

          applyCloudLedger(fetchedAccounts, fetchedTxs, accounts, transactions, supabaseUser.id);
          await fetchGeneratedKeys(supabaseUser.id);

          const profile: UserProfile = {
            id: supabaseUser.id,
            name: supabaseUser.user_metadata?.full_name || supabaseUser.email?.split('@')[0] || "Cloud User",
            email: supabaseUser.email || undefined,
            phone: supabaseUser.phone || undefined,
            avatarUrl: supabaseUser.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${supabaseUser.email || supabaseUser.id}`,
            authMethod: supabaseUser.app_metadata?.provider === 'google' ? 'google' : 'email',
            createdAt: Date.now()
          };
          setUser(profile);
          setShowLogin(false);
          setIsLocked(shouldLock);
          setPinInput("");
          setIsLoaded(true);
        } catch (err) {
          console.warn("Cloud sync not available, falling back to local storage:", err);
          toast({ title: "Offline Mode Active", description: "Using local storage for your data.", variant: "default" });
          await loadLocalStorageData(supabaseUser.id);
          
          const profile: UserProfile = {
            id: supabaseUser.id,
            name: supabaseUser.user_metadata?.full_name || supabaseUser.email?.split('@')[0] || "Cloud User",
            email: supabaseUser.email || undefined,
            phone: supabaseUser.phone || undefined,
            avatarUrl: supabaseUser.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/initials/svg?seed=${supabaseUser.email || supabaseUser.id}`,
            authMethod: supabaseUser.app_metadata?.provider === 'google' ? 'google' : 'email',
            createdAt: Date.now()
          };
          setUser(profile);
          setShowLogin(false);
          setIsLoaded(true);
        }
      } else {
        const savedUser = localStorage.getItem("rupee_ledger_user");
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          if (parsed.authMethod === 'guest') {
            setUser(parsed);
            setShowLogin(false);
            await loadLocalStorageData(parsed.id);
            setIsLoaded(true);
            return;
          } else if (parsed.authMethod === 'phone' || parsed.authMethod === 'whatsapp' || parsed.authMethod === 'emailOtp') {
            setUser(parsed);
            setShowLogin(false);
            setIsLocked(false);
            setPinInput("");
            const loadUserData = async () => {
              try {
                toast({ title: "Syncing with cloud...", description: "Fetching ledger database." });
                let syncData: any = null;
                
                
                if (!syncData) {
                    const token = await getAuthToken();
                    const syncRes = await fetch('/api/ledger/sync', {
                      method: 'POST',
                      headers: { 
                        'Content-Type': 'application/json',
                        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
                      },
                      body: JSON.stringify({ userId: parsed.id + '_' + (typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('branch') || 'hq') : 'hq'), action: 'pull' })
                  });
                  if (syncRes.ok) {
                    syncData = await syncRes.json();
                  }
                }
                
                let shouldLock = false;
                if (syncData) {
                  if (syncData.isOfflineFallback) {
                    await loadLocalStorageData(parsed.id);
                  } else if (syncData.exists) {
                    if (syncData.businessProfile) setBusinessProfile(syncData.businessProfile);
                    
                    const mergedSub = getMergedSubscription(syncData.subscription);
                    setSubscription(mergedSub);

                    // If local active key was merged and is not yet updated in Supabase, push it
                    if (mergedSub.licenseKey !== "FREE-TRIAL" && (!syncData.subscription || syncData.subscription.licenseKey !== mergedSub.licenseKey)) {
                      console.log("[SUBSCRIPTION] Local active key merged. Pushing updated subscription to Supabase.");
                      try {
                        await pushSyncToCloud(
                          parsed.id,
                          syncData.accounts || [],
                          syncData.transactions || [],
                          syncData.businessProfile || businessProfile,
                          mergedSub,
                          syncData.securitySettings || securitySettings,
                          syncData.clients || clients,
                          syncData.inventory || inventory,
                          syncData.invoices || invoices,
                          syncData.expenses || expenses,
                          syncData.recurringTemplates || recurringTemplates,
                          syncData.receipts || receipts
                        );
                      } catch (e) {
                        console.error("Failed to push merged subscription to Supabase", e);
                      }
                    }

                    if (syncData.securitySettings) {
                      const migrated = await migrateSecuritySettings(syncData.securitySettings, parsed.id);
                      setSecuritySettings(migrated);
                      if (migrated.pinEnabled && (migrated.hashedPinCode || migrated.pinCode)) {
                        shouldLock = true;
                      }
                    }
                    applyCloudLedger(syncData.accounts, syncData.transactions, accounts, transactions, parsed.id);
                    if (syncData.clients) setClients(syncData.clients);
                    if (syncData.inventory) setInventory(syncData.inventory);
                    if (syncData.invoices) setInvoices(syncData.invoices);
                    if (syncData.expenses) setExpenses(syncData.expenses);
                    if (syncData.recurringTemplates) setRecurringTemplates(syncData.recurringTemplates);
                    if (syncData.receipts) setReceipts(syncData.receipts);
                  } else {
                    const mergedSub = getMergedSubscription(null);
                    setSubscription(mergedSub);
                    await loadLocalStorageData(parsed.id);
                  }
                } else {
                  await loadLocalStorageData(parsed.id);
                }
                
                setIsLocked(shouldLock);
                await fetchGeneratedKeys(parsed.id);
                setIsLoaded(true);
              } catch (err) {
                console.error("Supabase user loading error on refresh:", err);
                await loadLocalStorageData(parsed.id);
                await fetchGeneratedKeys(parsed.id);
                setIsLoaded(true);
              }
            };
            loadUserData();
            return;
          }
        }
        // If we reach here, there is no valid Firebase user and no valid local saved user.
        // We MUST set isLoaded to true so that the Login screen can render!
        setIsLoaded(true);
      }
    });
    // 2. Load Razorpay Script dynamically
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      authSub.unsubscribe();
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  const [isTrialExpired, setIsTrialExpired] = useState(false);

  // 7-day free trial plan expiry check for all logins
  useEffect(() => {
    if (!isLoaded || !user) return;
    
    // Check if the user is using a free trial or has no license key
    const isTrial = !subscription.licenseKey || 
                    subscription.licenseKey === "FREE-TRIAL" || 
                    subscription.plan.toLowerCase().includes("trial");

    let currentlyExpired = false;

    if (isOwner) {
      currentlyExpired = false;
      setIsTrialExpired(false);
      if (subscription.status !== "active" || subscription.plan !== "Pro Business (Owner License)") {
        setSubscription(prev => ({
          ...prev,
          status: "active",
          plan: "Pro Business (Owner License)"
        }));
      }
    } else if (isTrial && subscription.purchasedAt) {
      const sevenDays = 7 * 24 * 60 * 60 * 1000;
      if (Date.now() - subscription.purchasedAt > sevenDays) {
        currentlyExpired = true;
        setIsTrialExpired(true);
        if (subscription.status !== "expired") {
          setSubscription(prev => ({
            ...prev,
            status: "expired"
          }));
        }
      } else {
        setIsTrialExpired(false);
      }
    } else if (isTrial && !subscription.purchasedAt) {
      // Fallback: If no purchasedAt exists, initialize it to now to start the 7 days trial
      setSubscription(prev => ({
        ...prev,
        purchasedAt: Date.now()
      }));
    } else if (!isTrial) {
      // Non-trial active key checks (keep active until its expire)
      const remainingDays = getRemainingDays(subscription);
      if (remainingDays > 0) {
        setIsTrialExpired(false);
        if (subscription.status !== "active") {
          console.log(`[SUBSCRIPTION] Key ${subscription.licenseKey} has ${remainingDays} days left. Auto-reactivating.`);
          setSubscription(prev => ({
            ...prev,
            status: "active"
          }));
        }
      } else {
        currentlyExpired = true;
        setIsTrialExpired(true);
        if (subscription.status === "active") {
          console.log(`[SUBSCRIPTION] Key ${subscription.licenseKey} has expired.`);
          setSubscription(prev => ({
            ...prev,
            status: "expired"
          }));
        }
      }
    }

    // Auto renew if expired and has unused generated keys in inventory
    const hasExpiredLicense = subscription.status === "expired" || currentlyExpired || isTrialExpired;
    if (hasExpiredLicense && generatedKeysList.length > 0) {
      const unusedKeyObj = generatedKeysList.find(k => k.status === "unused");
      if (unusedKeyObj) {
        console.log(`[SUBSCRIPTION] Expired. Auto-activating unused key from inventory: ${unusedKeyObj.key}`);
        autoActivateKey(unusedKeyObj.key);
      }
    }
  }, [isLoaded, user, subscription, generatedKeysList]);

  // Periodic concurrent system lock verification hook
  useEffect(() => {
    if (!isLoaded || !user) return;
    if (isOwner) return;
    if (!subscription.licenseKey || subscription.licenseKey === "FREE-TRIAL") return;

    let active = true;
    const verifyKeyOnServer = async () => {
      if (user.authMethod === 'guest') return;
      try {
        const token = await getAuthToken();
        const res = await fetch('/api/keys', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
          body: JSON.stringify({
            key: subscription.licenseKey,
            userId: user.id,
            deviceId: getDeviceId()
          })
        });
        if (!active) return;

        if (!res.ok) {
          const data = await res.json();
          const errorMsg = data.error || "License verification failed.";
          toast({
            title: "License Blocked",
            description: errorMsg,
            variant: "destructive"
          });
          // Reset to expired trial to block features
          setSubscription({
            status: "expired",
            plan: "Free Trial (Expired)",
            price: "Free",
            renewalDate: "",
            licenseKey: "FREE-TRIAL"
          });
        }
      } catch (err) {
        console.warn("Could not verify license key with server:", err);
      }
    };

    // Run verification on mount/load
    verifyKeyOnServer();

    // Check again every 3 minutes
    const interval = setInterval(verifyKeyOnServer, 3 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isLoaded, user?.id, subscription.licenseKey]);

  // Sync to local storage

  useEffect(() => {
    if (isLoaded) {
      try { preserveDeviceLedger(localStorage, user?.id || 'guest_local', activeBranchId); } catch { /* retain live records if snapshot storage is full */ }
      const storageSuffix = (user ? user.id : "guest_local") + "_" + activeBranchId;
      localStorage.setItem(`rupee_ledger_accounts_${storageSuffix}`, JSON.stringify(accounts));
      localStorage.setItem(`rupee_ledger_transactions_${storageSuffix}`, JSON.stringify(transactions));
      localStorage.setItem(`rupee_ledger_clients_${storageSuffix}`, JSON.stringify(clients));
      localStorage.setItem(`rupee_ledger_inventory_${storageSuffix}`, JSON.stringify(inventory));
      localStorage.setItem(`rupee_ledger_invoices_${storageSuffix}`, JSON.stringify(invoices));
      localStorage.setItem(`rupee_ledger_expenses_${storageSuffix}`, JSON.stringify(expenses));
      localStorage.setItem(`rupee_ledger_recurring_${storageSuffix}`, JSON.stringify(recurringTemplates));
      localStorage.setItem(`rupee_ledger_receipts_${storageSuffix}`, JSON.stringify(receipts));
      localStorage.setItem("rupee_ledger_business_profile", JSON.stringify(businessProfile));
      localStorage.setItem("rupee_ledger_subscription", JSON.stringify(subscription));
      localStorage.setItem("rupee_ledger_security", JSON.stringify(securitySettings));
      localStorage.setItem("rupee_ledger_cloud_backup_enabled", JSON.stringify(cloudBackupEnabled));
      if (user) {
        localStorage.setItem("rupee_ledger_user", JSON.stringify(user));
        // Sync configuration states to Supabase if logged in and cloud backup is enabled
        if (user.authMethod !== 'guest' && cloudBackupEnabled) {
          const syncConfig = async () => {
            try {
              await pushSyncToCloud(
                user.id,
                accounts,
                transactions,
                businessProfile,
                subscription,
                securitySettings
              );
            } catch (err) {
              console.error("Supabase config sync error:", err);
            }
          };
          syncConfig();
        }
      } else {
        localStorage.removeItem("rupee_ledger_user");
      }
    }
  }, [accounts, transactions, clients, inventory, invoices, expenses, recurringTemplates, receipts, businessProfile, subscription, securitySettings, user, isLoaded, cloudBackupEnabled]);

  // Expense mutations are independent of the legacy whole-ledger sync. A
  // partial local expense list must never instruct the server to delete rows.
  const expenseScope = `${user?.id || 'guest_local'}_${activeBranchId}`;
  const expenseContext = useRef({ scope: expenseScope, expenses });
  expenseContext.current = { scope: expenseScope, expenses };
  const expenseWriteInFlight = useRef(false);
  const expenseCloudEnabled = !!user && user.authMethod !== 'guest' && cloudBackupEnabled;
  const expenseStorageLabel = expenseCloudEnabled ? 'Cloud saves require a connection' : 'Expenses saved on this device';
  const commitExpense = async (expense: Expense, original: Expense | undefined, removing: boolean) => {
    if (!isLoaded) throw new Error('Your records are still loading. Please try again shortly.');
    if (expenseWriteInFlight.current) throw new Error('An expense is already being saved. Please wait.');
    const scope = expenseScope;
    expenseWriteInFlight.current = true;
    try {
      if (expenseCloudEnabled) {
        const token = await getAuthToken();
        if (!token) throw new Error('Sign in again before saving to the cloud. Your draft is retained.');
        const response = await fetch('/api/ledger/sync', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userId: scope, action: removing ? 'expense-delete' : 'expense-save', expense, originalExpense: original }),
          signal: AbortSignal.timeout(20000),
        });
        const result = await response.json();
        if (!response.ok || !result?.success || result.isOfflineFallback) throw new Error(result?.error || 'Cloud save was not confirmed. Your draft is retained; please retry.');
      }
      if (expenseContext.current.scope !== scope) throw new Error('Your account or branch changed. Open the original branch to review the saved expense.');
      const current = expenseContext.current.expenses;
      const next = removing ? current.filter(e => e.id !== expense.id) : current.some(e => e.id === expense.id) ? current.map(e => e.id === expense.id ? expense : e) : [...current, expense];
      try { localStorage.setItem(`rupee_ledger_expenses_${scope}`, JSON.stringify(next)); }
      catch { throw new Error(expenseCloudEnabled ? 'Saved to cloud, but this device is out of storage. Free space and reload to retrieve the expense.' : 'This device could not save the expense. Free browser storage and retry; your draft is retained.'); }
      expenseContext.current = { scope, expenses: next };
      setExpenses(next);
    } finally { expenseWriteInFlight.current = false; }
  };
  const saveExpense = (expense: Expense, original?: Expense) => commitExpense(expense, original, false);
  const deleteExpense = (expense: Expense) => commitExpense(expense, expense, true);

  // Load & persist GoGSTBill-suite extended workspace (documents, batch/serial, BOM, staff, audit logs, Go Drive)
  const suiteScope = `${user?.id || 'guest_local'}_${activeBranchId}`;
  useEffect(() => {
    let alive = true;
    setSuiteLoaded(false);
    loadSuiteState(suiteScope).then((loaded) => {
      if (!alive) return;
      setSuiteState(loaded);
      setSuiteLoaded(true);
    });
    return () => { alive = false; };
  }, [suiteScope]);

  useEffect(() => {
    if (!suiteLoaded) return;
    void saveSuiteState(suiteScope, suiteState);
  }, [suiteState, suiteScope, suiteLoaded]);

  const updateSuite = (updater: (prev: GstSuiteState) => GstSuiteState) => {
    setSuiteState((prev) => updater(prev));
  };

  const logActivity = (
    action: ActivityLogEntry['action'],
    target: string,
    details: string,
    moduleName: string = activeTab,
  ) => {
    const actor = activeStaff ? `${activeStaff.name} (${activeStaff.userId})` : (user?.name || 'Owner');
    updateSuite((prev) => ({
      ...prev,
      activityLogs: appendActivityLog(prev.activityLogs, { actor, action, module: moduleName, target, details }),
    }));
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = staffUserIdInput.trim();
    const pwd = staffPasswordInput.trim();
    if (!uid || !pwd) {
      toast({ title: 'Enter User ID & Password', variant: 'destructive' });
      return;
    }
    const candidateState = suiteState.staffAccounts.length ? suiteState : await loadSuiteState(`guest_local_${activeBranchId}`);
    const match = candidateState.staffAccounts.find(
      (s) => s.userId.toLowerCase() === uid.toLowerCase() && s.password === pwd,
    );
    if (!match) {
      toast({ title: 'Invalid Staff Credentials', description: 'Check User ID or Password.', variant: 'destructive' });
      return;
    }
    if (!isWithinStaffAccessWindow(match)) {
      updateSuite((prev) => ({
        ...prev,
        loginLogs: appendLoginLog(prev.loginLogs, {
          actor: `${match.name} (${match.userId})`,
          method: 'Staff User ID',
          device: navigator.userAgent.slice(0, 64),
          location: 'Web Browser',
          status: 'Blocked (Outside Hours)',
        }),
      }));
      toast({
        title: 'Access Outside Working Hours',
        description: match.timeAccess.enabled
          ? `Allowed window: ${match.timeAccess.startTime} - ${match.timeAccess.endTime}.`
          : 'This staff account is currently disabled.',
        variant: 'destructive',
      });
      return;
    }
    const staffUser: UserProfile = {
      id: 'guest_local',
      name: `${match.name} (${match.role})`,
      email: match.email || undefined,
      phone: match.phone || undefined,
      authMethod: 'guest',
      createdAt: Date.now(),
    };
    setActiveStaff(match);
    setUser(staffUser);
    await loadLocalStorageData('guest_local');
    updateSuite((prev) => ({
      ...prev,
      loginLogs: appendLoginLog(prev.loginLogs, {
        actor: `${match.name} (${match.userId})`,
        method: 'Staff User ID',
        device: navigator.userAgent.slice(0, 64),
        location: 'Web Browser',
        status: 'Success',
      }),
    }));
    setShowLogin(false);
    setIsLocked(false);
    setStaffPasswordInput('');
    toast({ title: `Signed in as ${match.name}`, description: `Role: ${match.role}` });
  };

  // User Authentication Logic
  const handleGuestLogin = () => {
    const guestUser: UserProfile = {
      id: "guest_" + Math.random().toString(36).substring(2, 10),
      name: "Guest User",
      authMethod: "guest",
      avatarUrl: "https://api.dicebear.com/7.x/bottts/svg?seed=guest",
      createdAt: Date.now()
    };
    setUser(guestUser);
    setShowLogin(false);
    setIsLocked(false);
    setPinInput("");
    toast({ title: "Logged in as Guest", description: "All data will remain saved locally." });
  };

  const handleGoogleLogin = async () => {
    toast({ title: "Connecting to Google...", description: "Opening Google Auth popup." });
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google' });
      if (error) throw error;
    } catch (error) {
      console.error("Google Auth error:", error);
      toast({
        title: "Google Sign-In Failed",
        description: error instanceof Error ? error.message : "Authentication aborted.",
        variant: "destructive"
      });
    }
  };

  // ── Phone OTP (server-side) ─────────────────────────────────────
  const handleSendOTP = async () => {
    if (!phoneInput || phoneInput.length < 10) {
      toast({ title: "Invalid Phone Number", description: "Please enter a valid 10-digit phone number.", variant: "destructive" });
      return;
    }
    try {
      const res = await fetch('/api/auth/phone-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneInput, action: 'send' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOtpSent(true);
      // In dev/demo mode the OTP is returned; store it in generatedOtp for display
      if (data.devOtp) {
        setGeneratedOtp(data.devOtp);
        toast({ title: "OTP Sent (Demo)", description: `Your OTP: ${data.devOtp}` });
      } else {
        setGeneratedOtp("");
        toast({ title: "OTP Sent", description: `SMS sent to +91 ${phoneInput}` });
      }
    } catch (err) {
      toast({ title: "Failed to Send OTP", description: err instanceof Error ? err.message : "Server error.", variant: "destructive" });
    }
  };

  const handleVerifyOTP = async () => {
    if (!otpInput || otpInput.length < 6) {
      toast({ title: "Enter OTP", description: "Please enter the 6-digit OTP.", variant: "destructive" });
      return;
    }
    try {
      const res = await fetch('/api/auth/phone-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneInput, action: 'verify', otp: otpInput })
      });
      const data = await res.json();
      if (!res.ok || !data.verified) throw new Error(data.error || 'Verification failed.');

      if (data.token) {
        localStorage.setItem("rupee_ledger_token", data.token);
      }

      const phoneId = 'p_' + phoneInput;
      const phoneUser: UserProfile = {
        id: phoneId,
        name: `User ${phoneInput.slice(-4)}`,
        phone: phoneInput,
        authMethod: 'phone',
        avatarUrl: `https://api.dicebear.com/7.x/identicon/svg?seed=${phoneInput}`,
        createdAt: Date.now()
      };
      toast({ title: 'Syncing with cloud...', description: 'Fetching ledger database.' });
      try {
        let shouldLock = false;
        let fetchedAccounts: Account[] = [];
        let fetchedTxs: Transaction[] = [];
        let syncData: any = null;
        if (!syncData) {
            const syncRes = await fetch('/api/ledger/sync', {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                ...(data.token ? { 'Authorization': `Bearer ${data.token}` } : {})
              },
              body: JSON.stringify({ userId: phoneId + '_' + (typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('branch') || 'hq') : 'hq'), action: 'pull' })
            });
            if (syncRes.ok) {
              syncData = await syncRes.json();
            }
        }
        
        if (syncData) {
          if (syncData.isOfflineFallback) {
            await loadLocalStorageData(phoneId);
          } else {
            if (syncData.exists) {
              if (syncData.businessProfile) setBusinessProfile(syncData.businessProfile);
              
              const mergedSub = getMergedSubscription(syncData.subscription);
              setSubscription(mergedSub);

              // Push merged subscription if it contains a newly merged local key
              if (mergedSub.licenseKey !== "FREE-TRIAL" && (!syncData.subscription || syncData.subscription.licenseKey !== mergedSub.licenseKey)) {
                try {
                  await pushSyncToCloud(
                    phoneId,
                    syncData.accounts || [],
                    syncData.transactions || [],
                    syncData.businessProfile || businessProfile,
                    mergedSub,
                    syncData.securitySettings || securitySettings
                  );
                } catch (e) {
                  console.error("Failed to push merged subscription", e);
                }
              }

              if (syncData.securitySettings) {
                const migrated = await migrateSecuritySettings(syncData.securitySettings, phoneId);
                setSecuritySettings(migrated);
                if (migrated.pinEnabled && (migrated.hashedPinCode || migrated.pinCode)) shouldLock = true;
              }
              fetchedAccounts = syncData.accounts || [];
              fetchedTxs = syncData.transactions || [];
            } else {
              const mergedSub = getMergedSubscription(null);
              setSubscription(mergedSub);
              await pushSyncToCloud(phoneId, [], [], businessProfile, mergedSub, securitySettings);
            }
          }
        } else {
          await loadLocalStorageData(phoneId);
        }
        applyCloudLedger(fetchedAccounts, fetchedTxs, accounts, transactions, phoneId);
        await fetchGeneratedKeys(phoneId);
        setUser(phoneUser);
        setShowLogin(false);
        setIsLocked(shouldLock);
        setPinInput('');
        setOtpSent(false);
        setOtpInput('');
        setPhoneInput('');
        toast({ title: 'Verification Successful', description: 'Your phone number is authenticated.' });
      } catch (err) {
        console.error('Supabase phone login error:', err);
        setUser(phoneUser);
        setShowLogin(false);
        await loadLocalStorageData(phoneId);
        setOtpSent(false);
        setOtpInput('');
        setPhoneInput('');
      }
    } catch (err) {
      toast({ title: 'Incorrect OTP', description: err instanceof Error ? err.message : 'Verification failed.', variant: 'destructive' });
    }
  };

  // ── WhatsApp OTP (server-side) ──────────────────────────────────
  const handleSendWhatsappOTP = async () => {
    if (!whatsappInput || whatsappInput.length < 10) {
      toast({ title: "Invalid Phone Number", description: "Please enter a valid 10-digit WhatsApp number.", variant: "destructive" });
      return;
    }
    setWhatsappOtpLoading(true);
    try {
      const res = await fetch('/api/auth/whatsapp-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: whatsappInput, action: 'send' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setWhatsappOtpSent(true);
      if (data.devOtp) {
        setWhatsappGeneratedOtp(data.devOtp);
        toast({ title: "WhatsApp OTP Sent (Demo)", description: `Your OTP: ${data.devOtp}` });
      } else {
        setWhatsappGeneratedOtp("");
        toast({ title: "WhatsApp OTP Sent", description: `OTP sent to WhatsApp +91 ${whatsappInput}` });
      }
    } catch (err) {
      toast({ title: "Failed to Send OTP", description: err instanceof Error ? err.message : "Server error.", variant: "destructive" });
    } finally {
      setWhatsappOtpLoading(false);
    }
  };

  const handleVerifyWhatsappOTP = async () => {
    if (!whatsappOtpInput || whatsappOtpInput.length < 6) {
      toast({ title: "Enter OTP", description: "Please enter the 6-digit OTP.", variant: "destructive" });
      return;
    }
    setWhatsappOtpLoading(true);
    try {
      const res = await fetch('/api/auth/whatsapp-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: whatsappInput, action: 'verify', otp: whatsappOtpInput })
      });
      const data = await res.json();
      if (!res.ok || !data.verified) throw new Error(data.error || 'Verification failed.');

      if (data.token) {
        localStorage.setItem("rupee_ledger_token", data.token);
      }

      const phoneId = 'p_' + whatsappInput;
      const whatsappUser: UserProfile = {
        id: phoneId,
        name: `User ${whatsappInput.slice(-4)}`,
        phone: whatsappInput,
        authMethod: 'whatsapp',
        avatarUrl: `https://api.dicebear.com/7.x/identicon/svg?seed=${whatsappInput}`,
        createdAt: Date.now()
      };
      toast({ title: 'Syncing with cloud...', description: 'Fetching ledger database.' });
      try {
        let shouldLock = false;
        let fetchedAccounts: Account[] = [];
        let fetchedTxs: Transaction[] = [];
        let syncData: any = null;
        if (!syncData) {
            const syncRes = await fetch('/api/ledger/sync', {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                ...(data.token ? { 'Authorization': `Bearer ${data.token}` } : {})
              },
              body: JSON.stringify({ userId: phoneId + '_' + (typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('branch') || 'hq') : 'hq'), action: 'pull' })
            });
            if (syncRes.ok) {
              syncData = await syncRes.json();
            }
        }
        
        if (syncData) {
          if (syncData.isOfflineFallback) {
            await loadLocalStorageData(phoneId);
          } else {
            if (syncData.exists) {
              if (syncData.businessProfile) setBusinessProfile(syncData.businessProfile);
              
              const mergedSub = getMergedSubscription(syncData.subscription);
              setSubscription(mergedSub);

              // Push merged subscription if it contains a newly merged local key
              if (mergedSub.licenseKey !== "FREE-TRIAL" && (!syncData.subscription || syncData.subscription.licenseKey !== mergedSub.licenseKey)) {
                try {
                  await pushSyncToCloud(
                    phoneId,
                    syncData.accounts || [],
                    syncData.transactions || [],
                    syncData.businessProfile || businessProfile,
                    mergedSub,
                    syncData.securitySettings || securitySettings
                  );
                } catch (e) {
                  console.error("Failed to push merged subscription", e);
                }
              }

              if (syncData.securitySettings) {
                const migrated = await migrateSecuritySettings(syncData.securitySettings, phoneId);
                setSecuritySettings(migrated);
                if (migrated.pinEnabled && (migrated.hashedPinCode || migrated.pinCode)) shouldLock = true;
              }
              fetchedAccounts = syncData.accounts || [];
              fetchedTxs = syncData.transactions || [];
            } else {
              const mergedSub = getMergedSubscription(null);
              setSubscription(mergedSub);
              await pushSyncToCloud(phoneId, [], [], businessProfile, mergedSub, securitySettings);
            }
          }
        } else {
          await loadLocalStorageData(phoneId);
        }
        applyCloudLedger(fetchedAccounts, fetchedTxs, accounts, transactions, phoneId);
        await fetchGeneratedKeys(phoneId);
        setUser(whatsappUser);
        setShowLogin(false);
        setIsLocked(shouldLock);
        setPinInput('');
        setWhatsappOtpSent(false);
        setWhatsappOtpInput('');
        setWhatsappInput('');
      } catch (err) {
        console.error('Supabase whatsapp login error:', err);
        setUser(whatsappUser);
        setShowLogin(false);
        await loadLocalStorageData(phoneId);
        setWhatsappOtpSent(false);
        setWhatsappOtpInput('');
        setWhatsappInput('');
        toast({ title: 'Verification Successful', description: 'Your WhatsApp number is authenticated.' });
      }
    } catch (err) {
      toast({ title: 'Incorrect OTP', description: err instanceof Error ? err.message : 'Verification failed.', variant: 'destructive' });
    } finally {
      setWhatsappOtpLoading(false);
    }
  };

  // ── Email OTP login ──────────────────────────────────────────────
  const handleSendEmailOtp = async () => {
    if (!emailInput || !emailInput.includes('@')) {
      toast({ title: 'Invalid Email', description: 'Please enter a valid email address.', variant: 'destructive' });
      return;
    }
    setEmailOtpLoading(true);
    try {
      const res = await fetch('/api/auth/email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, action: 'send' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEmailOtpSent(true);
      if (data.devOtp) {
        toast({ title: 'OTP Sent (Demo)', description: `Your OTP: ${data.devOtp}` });
      } else {
        toast({ title: 'OTP Sent', description: `Check your inbox at ${emailInput}` });
      }
    } catch (err) {
      toast({ title: 'Failed to Send OTP', description: err instanceof Error ? err.message : 'Server error.', variant: 'destructive' });
    } finally {
      setEmailOtpLoading(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    if (!emailOtpInput || emailOtpInput.length < 6) {
      toast({ title: 'Enter OTP', description: 'Please enter the 6-digit OTP.', variant: 'destructive' });
      return;
    }
    setEmailOtpLoading(true);
    try {
      const res = await fetch('/api/auth/email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, action: 'verify', otp: emailOtpInput })
      });
      const data = await res.json();
      if (!res.ok || !data.verified) throw new Error(data.error || 'Verification failed.');

      if (data.token) {
        localStorage.setItem("rupee_ledger_token", data.token);
      }

      const emailId = 'e_' + emailInput.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
      const emailUser: UserProfile = {
        id: emailId,
        name: emailInput.split('@')[0],
        email: emailInput.trim().toLowerCase(),
        authMethod: 'emailOtp',
        avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${emailInput}`,
        createdAt: Date.now()
      };
      toast({ title: 'Syncing with cloud...', description: 'Fetching ledger database.' });
      try {
        let shouldLock = false;
        let fetchedAccounts: Account[] = [];
        let fetchedTxs: Transaction[] = [];
        let syncData: any = null;
        if (!syncData) {
            const syncRes = await fetch('/api/ledger/sync', {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                ...(data.token ? { 'Authorization': `Bearer ${data.token}` } : {})
              },
              body: JSON.stringify({ userId: emailId + '_' + (typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('branch') || 'hq') : 'hq'), action: 'pull' })
            });
            if (syncRes.ok) {
              syncData = await syncRes.json();
            }
        }
        
        if (syncData) {
          if (syncData.isOfflineFallback) {
            await loadLocalStorageData(emailId);
          } else {
            if (syncData.exists) {
              if (syncData.businessProfile) setBusinessProfile(syncData.businessProfile);
              
              const mergedSub = getMergedSubscription(syncData.subscription);
              setSubscription(mergedSub);

              // Push merged subscription if it contains a newly merged local key
              if (mergedSub.licenseKey !== "FREE-TRIAL" && (!syncData.subscription || syncData.subscription.licenseKey !== mergedSub.licenseKey)) {
                try {
                  await pushSyncToCloud(
                    emailId,
                    syncData.accounts || [],
                    syncData.transactions || [],
                    syncData.businessProfile || businessProfile,
                    mergedSub,
                    syncData.securitySettings || securitySettings
                  );
                } catch (e) {
                  console.error("Failed to push merged subscription", e);
                }
              }

              if (syncData.securitySettings) {
                const migrated = await migrateSecuritySettings(syncData.securitySettings, emailId);
                setSecuritySettings(migrated);
                if (migrated.pinEnabled && (migrated.hashedPinCode || migrated.pinCode)) shouldLock = true;
              }
              fetchedAccounts = syncData.accounts || [];
              fetchedTxs = syncData.transactions || [];
            } else {
              const mergedSub = getMergedSubscription(null);
              setSubscription(mergedSub);
              await pushSyncToCloud(emailId, [], [], businessProfile, mergedSub, securitySettings);
            }
          }
        } else {
          await loadLocalStorageData(emailId);
        }
        applyCloudLedger(fetchedAccounts, fetchedTxs, accounts, transactions, emailId);
        await fetchGeneratedKeys(emailId);
        setUser(emailUser);
        setShowLogin(false);
        setIsLocked(shouldLock);
        setPinInput('');
        setEmailOtpSent(false);
        setEmailOtpInput('');
        setEmailInput('');
        toast({ title: 'Welcome!', description: `Signed in as ${emailUser.email}` });
      } catch (err) {
        console.error('Supabase email OTP login error:', err);
        setUser(emailUser);
        setShowLogin(false);
        await loadLocalStorageData(emailId);
        setEmailOtpSent(false);
        setEmailOtpInput('');
        setEmailInput('');
      }
    } catch (err) {
      toast({ title: 'Incorrect OTP', description: err instanceof Error ? err.message : 'Verification failed.', variant: 'destructive' });
    } finally {
      setEmailOtpLoading(false);
    }
  };

  // ── Guest account upgrade (email linkage) ────────────────────────
  const handleSendGuestUpgradeOtp = async () => {
    if (!guestUpgradeEmail || !guestUpgradeEmail.includes('@')) {
      toast({ title: 'Invalid Email', description: 'Enter a valid email to link your account.', variant: 'destructive' });
      return;
    }
    setGuestUpgradeLoading(true);
    try {
      const res = await fetch('/api/auth/email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: guestUpgradeEmail, action: 'send' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setGuestUpgradeOtpSent(true);
      if (data.devOtp) {
        setGuestUpgradeDevOtp(data.devOtp);
        toast({ title: 'OTP Sent (Demo)', description: `Your OTP: ${data.devOtp}` });
      } else {
        setGuestUpgradeDevOtp('');
        toast({ title: 'OTP Sent', description: `Check your inbox at ${guestUpgradeEmail}` });
      }
    } catch (err) {
      toast({ title: 'Failed to Send OTP', description: err instanceof Error ? err.message : "Server error.", variant: 'destructive' });
    } finally {
      setGuestUpgradeLoading(false);
    }
  };

  const handleVerifyGuestUpgrade = async () => {
    if (!guestUpgradeOtp || guestUpgradeOtp.length < 6) {
      toast({ title: 'Enter OTP', description: 'Please enter the 6-digit OTP.', variant: 'destructive' });
      return;
    }
    setGuestUpgradeLoading(true);
    try {
      const res = await fetch('/api/auth/email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: guestUpgradeEmail, action: 'verify', otp: guestUpgradeOtp })
      });
      const data = await res.json();
      if (!res.ok || !data.verified) throw new Error(data.error || 'Verification failed.');

      const emailId = 'e_' + guestUpgradeEmail.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
      const upgradedUser: UserProfile = {
        id: emailId,
        name: guestUpgradeEmail.split('@')[0],
        email: guestUpgradeEmail.trim().toLowerCase(),
        authMethod: 'emailOtp',
        avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${guestUpgradeEmail}`,
        createdAt: Date.now()
      };

      // Migrate local guest data to cloud
      toast({ title: 'Linking Account...', description: 'Migrating your ledger data to cloud.' });
      try {
        await pushSyncToCloud(emailId, accounts, transactions, businessProfile, subscription, securitySettings);
        toast({ title: 'Account Linked!', description: `Your ledger is now saved under ${guestUpgradeEmail}` });
      } catch (err) {
        console.error('Guest migration error:', err);
        toast({ title: 'Cloud Sync Failed', description: 'Data kept locally. Try again later.', variant: 'destructive' });
      }

      setUser(upgradedUser);
      setShowGuestUpgradeModal(false);
      setGuestUpgradeEmail('');
      setGuestUpgradeOtp('');
      setGuestUpgradeOtpSent(false);
      setGuestUpgradeDevOtp('');
    } catch (err) {
      toast({ title: 'Incorrect OTP', description: err instanceof Error ? err.message : 'Verification failed.', variant: 'destructive' });
    } finally {
      setGuestUpgradeLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !passwordInput) return;
    if (passwordInput.length < 6) {
      toast({
        title: "Weak Password",
        description: "Password must be at least 6 characters.",
        variant: "destructive"
      });
      return;
    }
    toast({ title: "Authenticating...", description: "Checking credentials." });
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: emailInput, password: passwordInput });
      if (signInError) throw signInError;
    } catch (err: unknown) {
      const authErr = err as { code?: string; message?: string };
      if (authErr.code === 'auth/user-not-found' || authErr.code === 'auth/invalid-credential' || authErr.code === 'auth/cannot-find-user') {
        toast({ title: "Registering...", description: "Creating a new account." });
        try {
          const { error: signUpError } = await supabase.auth.signUp({ email: emailInput, password: passwordInput });
          if (signUpError) throw signUpError;
        } catch (createErr) {
          console.error("Firebase signup error:", createErr);
          toast({
            title: "Signup Failed",
            description: createErr instanceof Error ? createErr.message : "Registration failed.",
            variant: "destructive"
          });
        }
      } else {
        console.error("Firebase login error:", err);
        toast({
          title: "Authentication Failed",
          description: authErr.message || "An unexpected error occurred.",
          variant: "destructive"
        });
      }
    }
  };

  const handleLogout = async () => {
    toast({ title: "Logging out...", description: "Clearing session data." });
    await supabase.auth.signOut();
    localStorage.removeItem("rupee_ledger_user");
    localStorage.removeItem("rupee_ledger_token");
    setUser(null);
    setAccounts([]);
    setTransactions([]);
    setBusinessProfile({
      companyName: "",
      address: "",
      gstin: "",
      phone: "",
      printFooter: ""
    });
    setClients([]);
    setInventory([]);
    setInvoices([]);
    setExpenses([]);
    setRecurringTemplates([]);
    setReceipts([]);
    setActiveStaff(null);
    setShowLogin(true);
    setIsLocked(false);
  };

  // Business Profile and Security Handlers
  const handleProfileChange = (key: keyof BusinessProfile, value: string) => {
    setBusinessProfile(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handlePinCodeChange = async (code: string) => {
    const cleaned = code.replace(/\D/g, "").slice(0, 4);
    let hashed = "";
    if (cleaned.length === 4) {
      hashed = await hashPin(cleaned, user?.id || "guest_local");
    }
    setSecuritySettings(prev => ({
      ...prev,
      pinCode: cleaned,
      hashedPinCode: cleaned.length === 0 ? "" : (hashed || prev.hashedPinCode)
    }));
  };

  const togglePinSecurity = () => {
    const isCurrentlyEnabled = securitySettings.pinEnabled;
    if (!isCurrentlyEnabled) {
      const hasPin = (securitySettings.pinCode && securitySettings.pinCode.length === 4) ||
                     (securitySettings.hashedPinCode && securitySettings.hashedPinCode.length === 64);
      if (!hasPin) {
        toast({
          title: "Setup PIN First",
          description: "Please enter a 4-digit numeric PIN code before enabling the security lock.",
          variant: "destructive"
        });
        return;
      }
    }
    setSecuritySettings(prev => ({
      ...prev,
      pinEnabled: !prev.pinEnabled
    }));
    toast({
      title: !isCurrentlyEnabled ? "Security PIN Locked" : "Security PIN Unlocked",
      description: !isCurrentlyEnabled 
        ? "App is now configured to lock on startup." 
        : "App startup lock has been disabled."
    });
  };

  // Subscription helpers
  const daysRemaining = useMemo(() => {
    try {
      const parsedDate = parse(subscription.renewalDate, "dd-MM-yyyy", new Date());
      const diffTime = parsedDate.getTime() - new Date().getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays > 0 ? diffDays : 0;
    } catch {
      return 0;
    }
  }, [subscription.renewalDate]);



  const handleBuyLicenseKey = async (duration: "monthly" | "annual") => {
    try {
      let purchaserEmail = user?.email || "";
      if (!purchaserEmail) {
        const inputEmail = prompt("Please enter your email address for key delivery:");
        if (!inputEmail || !inputEmail.includes("@")) {
          toast({
            title: "Email Required",
            description: "A valid email address is required to deliver your license key.",
            variant: "destructive"
          });
          return;
        }
        purchaserEmail = inputEmail.trim();
      }

      const amount = duration === "annual" ? 1999 : 199;
      const targetUrl = typeof window !== 'undefined' && window.location.origin.startsWith('http')
        ? ''
        : 'https://www.rupeeledgerpro.com';

      const verifyUrl = `${targetUrl}/api/razorpay/verify`;

      toast({
        title: "Initiating Payment Gateway...",
        description: `Preparing payment for your ${duration} Pro Key.`
      });

      const orderResponse = await fetch(`${targetUrl}/api/razorpay/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, userId: user?.id || 'guest_local', duration })
      });

      if (!orderResponse.ok) {
        throw new Error("Unable to initialize order with server gateway.");
      }

      const order = await orderResponse.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const RazorpayConstructor = (window as any).Razorpay;

      // Handle offline or mock orders (missing API keys on server side)
      if (!RazorpayConstructor || order.isMock) {
        toast({
          title: "Gateway Mock Mode",
          description: "Server keys missing. Running simulated checkout...",
        });

        const verifyResponse = await fetch(verifyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_order_id: order.id,
            razorpay_payment_id: 'pay_mock_' + Math.random().toString(36).substring(2, 10),
            razorpay_signature: 'sig_mock_' + Math.random().toString(36).substring(2, 10),
            userId: user?.id || 'guest_local',
            duration,
            email: purchaserEmail,
            purchaserContact: user?.phone || purchaserEmail
          })
        });

        if (!verifyResponse.ok) {
          throw new Error("Simulated verification was rejected.");
        }

        const verifyResult = await verifyResponse.json();
        if (verifyResult.verified && verifyResult.licenseKey) {
          setBoughtKey({ key: verifyResult.licenseKey, duration: duration === "annual" ? "Annual (365 Days)" : "Monthly (30 Days)" });
          if (isOwner && user?.id) {
            fetchGeneratedKeys(user.id);
          }
        } else {
          toast({ title: "Verification Failed", description: "Verification rejected.", variant: "destructive" });
        }
        return;
      }

      const options = {
        key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_live_T5M6deMH7KrUEn',
        amount: order.amount,
        currency: order.currency,
        name: 'Rupee Ledger Pro',
        description: `${duration === "annual" ? "Annual" : "Monthly"} License Key Purchase`,
        order_id: order.id,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        handler: async function (response: any) {
          try {
            toast({
              title: "Verifying Transaction...",
              description: "Validating signature parameters."
            });

            const verifyResponse = await fetch(verifyUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                userId: user?.id || 'guest_local',
                duration,
                email: purchaserEmail,
                purchaserContact: user?.phone || purchaserEmail
              })
            });

            if (!verifyResponse.ok) {
              throw new Error("Payment signature verification failed.");
            }

            const verifyResult = await verifyResponse.json();
            if (verifyResult.verified && verifyResult.licenseKey) {
              setBoughtKey({ key: verifyResult.licenseKey, duration: duration === "annual" ? "Annual (365 Days)" : "Monthly (30 Days)" });
              if (isOwner && user?.id) {
                fetchGeneratedKeys(user.id);
              }
            } else {
              toast({
                title: "Invalid Signature",
                description: "Security check rejected payment authenticity.",
                variant: "destructive"
              });
            }
          } catch (err) {
            console.error('Verify fetch error:', err);
            let errMsg = 'Failed to connect to verification server.';
            if (err instanceof Error) errMsg = err.message;
            toast({
              title: "Verification Failure",
              description: errMsg,
              variant: "destructive"
            });
          }
        },
        prefill: {
          name: businessProfile.companyName || 'RupeeLedger Member',
          contact: businessProfile.phone || '9999999999',
          email: purchaserEmail
        },
        theme: {
          color: '#1B3A5F'
        }
      };

      const rzp = new RazorpayConstructor(options);
      rzp.open();
    } catch (error) {
      console.error('Checkout error:', error);
      toast({
        title: "Checkout Initiation Failed",
        description: error instanceof Error ? error.message : "An unexpected error occurred.",
        variant: "destructive"
      });
    }
  };

  const fetchGeneratedKeys = async (userId: string) => {
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/keys?userId=${userId}`, {
        headers: { ...(token ? { 'Authorization': `Bearer ${token}` } : {}) }
      });
      if (!res.ok) throw new Error('API failed');
      const data = await res.json();
      if (data.isOfflineFallback) {
        throw new Error('Offline fallback');
      }
      let fetchedKeys = data.keys || [];
      const localKeysStr = localStorage.getItem(`rupee_ledger_generated_keys_${userId}`);
      if (localKeysStr) {
        try {
          const parsedLocal = JSON.parse(localKeysStr);
          const fetchedKeyStrings = new Set(fetchedKeys.map((k: any) => k.key));
          const missingLocalKeys = parsedLocal.filter((k: any) => !fetchedKeyStrings.has(k.key));
          
          if (missingLocalKeys.length > 0) {
            // Push missing keys to backend
            Promise.all(missingLocalKeys.map((k: any) => 
              fetch('/api/keys', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
                body: JSON.stringify({
                  key: k.key,
                  durationDays: k.duration === "Annual" ? 365 : 30,
                  createdBy: userId
                })
              })
            )).catch(console.error);
          }

          fetchedKeys = [...missingLocalKeys, ...fetchedKeys];
          fetchedKeys.sort((a: any, b: any) => b.createdAt - a.createdAt);
        } catch(e) {}
      }
      setGeneratedKeysList(fetchedKeys);
      localStorage.setItem(`rupee_ledger_generated_keys_${userId}`, JSON.stringify(fetchedKeys));
    } catch (err) {
      console.warn("Backend keys fetch failed, using local keys.", err);
      const localKeys = localStorage.getItem(`rupee_ledger_generated_keys_${userId}`);
      if (localKeys) {
        setGeneratedKeysList(JSON.parse(localKeys));
      }
    }
  };

  const handleGenerateLicenseKey = async () => {
    if (!isOwner) {
      toast({
        title: "Access Denied",
        description: "Only the system owner is authorized to generate license keys.",
        variant: "destructive"
      });
      return;
    }
    setIsGeneratingKey(true);
    try {
      const keyPart1 = Math.random().toString(36).substring(2, 6).toUpperCase();
      const keyPart2 = Math.random().toString(36).substring(2, 6).toUpperCase();
      const keyPart3 = Math.random().toString(36).substring(2, 6).toUpperCase();
      const newKey = `RL-PRO-${keyPart1}-${keyPart2}-${keyPart3}`;
      
      const durationDays = vendorKeyDuration === "annual" ? 365 : 30;
      
      let savedToCloud = false;
      if (user && user.authMethod !== 'guest') {
        try {
          const token = await getAuthToken();
          const res = await fetch('/api/keys', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
            body: JSON.stringify({
              key: newKey,
              durationDays,
              createdBy: user.id
            })
          });
          if (res.ok) {
            const data = await res.json();
            savedToCloud = !data.isOfflineFallback;
          }
        } catch (e) {
          console.warn("Cloud key generation failed, falling back to local mode", e);
        }
      }
      
      if (savedToCloud) {
        toast({
          title: "License Key Generated",
          description: `Key ${newKey} is saved to cloud keys database.`
        });
        if (user) await fetchGeneratedKeys(user.id);
      } else {
        const newLocalKey = {
          key: newKey,
          duration: vendorKeyDuration === "annual" ? "Annual" : "Monthly",
          createdAt: Date.now(),
          status: "unused"
        };
        setGeneratedKeysList(prev => {
          const newList = [newLocalKey, ...prev];
          localStorage.setItem(`rupee_ledger_generated_keys_${user?.id || 'guest_local'}`, JSON.stringify(newList));
          return newList;
        });
        toast({
          title: "License Key Generated (Local Mode)",
          description: `Key ${newKey} is stored in local reseller memory.`
        });
      }
    } catch (err) {
      console.error("Error generating key:", err);
      toast({
        title: "Key Generation Failed",
        description: "An unexpected error occurred.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingKey(false);
    }
  };

  const autoActivateKey = async (keyStr: string) => {
    let activatedCloud = false;
    let durationDays = 30;

    if (user && user.authMethod !== 'guest') {
      try {
        const token = await getAuthToken();
        const res = await fetch('/api/keys', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
          body: JSON.stringify({
            key: keyStr,
            userId: user.id,
            deviceId: getDeviceId()
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (!data.error && !data.isOfflineFallback) {
            activatedCloud = true;
            durationDays = data.durationDays || 30;
          }
        }
      } catch (e) {
        console.warn("Cloud auto-activation failed", e);
      }
    }

    if (activatedCloud) {
      const newRenewalStr = format(addDays(new Date(), durationDays), "dd-MM-yyyy");
      const planName = durationDays === 365 ? "Pro Business (Annual License)" : "Pro Business (Monthly License)";
      const priceStr = durationDays === 365 ? "₹1,999 / year" : "₹199 / month";
      
      const newSub: Subscription = {
        status: "active",
        plan: planName,
        price: priceStr,
        renewalDate: newRenewalStr,
        licenseKey: keyStr,
        purchasedAt: Date.now()
      };
      setSubscription(newSub);
      if (user && user.id) {
        pushSyncToCloud(user.id, accounts, transactions, businessProfile, newSub, securitySettings).catch(console.error);
      }
      toast({
        title: "License Auto-Activated",
        description: `Your subscription has been renewed using an unused key from your inventory!`
      });
    } else {
      // Local validation fallback
      const localKeyObj = generatedKeysList.find(k => k.key === keyStr);
      if (localKeyObj && localKeyObj.status === "unused") {
        setGeneratedKeysList(prev => {
          const newList = prev.map(k => k.key === keyStr ? { ...k, status: "used", usedBy: user?.id || 'guest_local', usedAt: Date.now() } : k);
          localStorage.setItem(`rupee_ledger_generated_keys_${user?.id || 'guest_local'}`, JSON.stringify(newList));
          return newList;
        });

        const days = localKeyObj.duration === "Annual" ? 365 : 30;
        const newRenewalStr = format(addDays(new Date(), days), "dd-MM-yyyy");
        const planName = days === 365 ? "Pro Business (Annual License)" : "Pro Business (Monthly License)";
        const priceStr = days === 365 ? "₹1,999 / year" : "₹199 / month";
        
        const newSub: Subscription = {
          status: "active",
          plan: planName,
          price: priceStr,
          renewalDate: newRenewalStr,
          licenseKey: keyStr,
          purchasedAt: Date.now()
        };
        setSubscription(newSub);
        toast({
          title: "License Auto-Activated (Offline)",
          description: `Renewed under local policy rules using unused inventory key.`
        });
        if (user && user.id && user.authMethod !== 'guest') {
          pushSyncToCloud(user.id, accounts, transactions, businessProfile, newSub, securitySettings).catch(console.error);
        }
      }
    }
  };

  const [licenseInput, setLicenseInput] = useState("");
  const handleActivateKey = async () => {
    const keyStr = licenseInput.trim().toUpperCase();
    if (!keyStr) return;

    let activatedCloud = false;
    let durationDays = 30;
    let cloudError = "";

    if (user && user.authMethod !== 'guest') {
      try {
        const token = await getAuthToken();
        const res = await fetch('/api/keys', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
          body: JSON.stringify({
            key: keyStr,
            userId: user.id,
            deviceId: getDeviceId()
          })
        });
        
        const data = await res.json();
        if (res.ok) {
          if (!data.error && !data.isOfflineFallback) {
            activatedCloud = true;
            durationDays = data.durationDays || 30;
          } else if (data.error) {
            cloudError = data.error;
          }
        } else {
          cloudError = data.error || "Server validation failed.";
        }
      } catch (e) {
        console.warn("Cloud activation failed, trying local", e);
      }
    }

    if (cloudError) {
      toast({ title: "Activation Failed", description: cloudError, variant: "destructive" });
      return;
    }

    if (activatedCloud) {
      const newRenewalStr = format(addDays(new Date(), durationDays), "dd-MM-yyyy");
      const planName = durationDays === 365 ? "Pro Business (Annual License)" : "Pro Business (Monthly License)";
      const priceStr = durationDays === 365 ? "₹1,999 / year" : "₹199 / month";
      
      const newSub: Subscription = {
        status: "active",
        plan: planName,
        price: priceStr,
        renewalDate: newRenewalStr,
        licenseKey: keyStr,
        purchasedAt: Date.now()
      };
      setSubscription(newSub);
      if (user && user.id) {
        pushSyncToCloud(user.id, accounts, transactions, businessProfile, newSub, securitySettings).catch(console.error);
      }
      toast({
        title: "License Activated",
        description: `Successfully upgraded to ${planName}!`
      });
      setLicenseInput("");
    } else {
      // Local validation logic
      const localKeyObj = generatedKeysList.find(k => k.key === keyStr);
      
      if (!localKeyObj && !keyStr.startsWith("RL-PRO-")) {
        toast({
          title: "Invalid Key",
          description: "The license key you entered is invalid or not found.",
          variant: "destructive"
        });
        return;
      }
      
      if (localKeyObj && localKeyObj.status === "used") {
        const localUserId = user?.id || 'guest_local';
        const isSameLocalUser = (localKeyObj as any).usedBy === localUserId;
        const localKeyDays = localKeyObj.duration === "Annual" ? 365 : 30;
        const expiryTime = ((localKeyObj as any).usedAt || localKeyObj.createdAt || Date.now()) + (localKeyDays * 24 * 60 * 60 * 1000);
        const isExpired = Date.now() > expiryTime;

        if (!isSameLocalUser) {
          toast({
            title: "Key Already Used",
            description: "This license key has already been activated by another account.",
            variant: "destructive"
          });
          return;
        } else if (isExpired) {
          toast({
            title: "Key Expired",
            description: "This license key has expired.",
            variant: "destructive"
          });
          return;
        }
      }

      // Mark local key as used (if it exists locally)
      if (localKeyObj) {
        setGeneratedKeysList(prev => {
          const newList = prev.map(k => k.key === keyStr ? { ...k, status: "used", usedBy: user?.id || 'guest_local', usedAt: Date.now() } : k);
          localStorage.setItem(`rupee_ledger_generated_keys_${user?.id || 'guest_local'}`, JSON.stringify(newList));
          return newList;
        });
      }
      
      let days = 30;
      if (localKeyObj) {
        days = localKeyObj.duration === "Annual" ? 365 : 30;
      } else {
        const isAnnual = keyStr.includes("ANNUAL") || keyStr.length > 15;
        days = isAnnual ? 365 : 30;
      }
      
      const newRenewalStr = format(addDays(new Date(), days), "dd-MM-yyyy");
      const planName = days === 365 ? "Pro Business (Annual License)" : "Pro Business (Monthly License)";
      const priceStr = days === 365 ? "₹1,999 / year" : "₹199 / month";
      
      const newSub: Subscription = {
        status: "active",
        plan: planName,
        price: priceStr,
        renewalDate: newRenewalStr,
        licenseKey: keyStr,
        purchasedAt: Date.now()
      };
      setSubscription(newSub);
      setLicenseInput("");
      toast({
        title: "License Activated (Offline Mode)",
        description: `License key verified under local policy rules.`,
      });
      if (user && user.id && user.authMethod !== 'guest') {
        pushSyncToCloud(user.id, accounts, transactions, businessProfile, newSub, securitySettings).catch(console.error);
      }
    }
  };

  // Lock Screen states & keystroke handlers
  const [pinInput, setPinInput] = useState("");
  
  const handleKeyPress = async (num: string) => {
    if (pinInput.length < 4) {
      const newPin = pinInput + num;
      setPinInput(newPin);
      if (newPin.length === 4) {
        const typedHash = await hashPin(newPin, user?.id || "guest_local");
        const matchesHashed = securitySettings.hashedPinCode && typedHash === securitySettings.hashedPinCode;
        const matchesPlaintext = !securitySettings.hashedPinCode && newPin === securitySettings.pinCode;
        
        if (matchesHashed || matchesPlaintext) {
          setIsLocked(false);
          setPinInput("");
          toast({ title: "Unlocked Successfully", description: "Welcome back to RupeeLedger." });
        } else {
          setTimeout(() => {
            setPinInput("");
            toast({ title: "Incorrect PIN", description: "Redirecting to authentication login screen.", variant: "destructive" });
            setShowLogin(true); // Automatically change screen to login page
          }, 300);
        }
      }
    }
  };
  
  const handleBackspace = () => {
    setPinInput(prev => prev.slice(0, -1));
  };

  useEffect(() => {
    if (!isLocked) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLocked, pinInput, securitySettings.hashedPinCode, securitySettings.pinCode]);

  // Recalculate helper
  /**
   * Apply a cloud pull to the device without letting it destroy anything.
   *
   * Load paths used to assign the response straight into state, so an empty or
   * truncated read replaced a good ledger with a worse one. This checks the
   * response looks complete, then merges by id rather than overwriting, so an
   * entry made offline or missed by the read survives. Disagreements on the
   * same id keep the device's copy and are surfaced instead of being dropped.
   *
   * Returns the data actually applied so callers can keep using it.
   */
  const applyCloudLedger = (
    cloudAccounts: Account[] | undefined,
    cloudTransactions: Transaction[] | undefined,
    localAccounts: Account[],
    localTransactions: Transaction[],
    ownerId: string,
  ): { accounts: Account[]; transactions: Transaction[] } => {
    const device = readDeviceLedger(localStorage, ownerId, activeBranchId);
    if (user?.id !== ownerId) { localAccounts = []; localTransactions = []; }
    try { preserveDeviceLedger(localStorage, ownerId, activeBranchId); } catch { /* retain live scoped copy */ }
    // Auth observers capture mount-time arrays; use the durable scoped copy.
    localAccounts = mergeById(device.accounts, localAccounts).merged;
    localTransactions = mergeById(device.transactions, localTransactions).merged;
    const incomingAccounts = Array.isArray(cloudAccounts) ? cloudAccounts : [];
    const incomingTransactions = Array.isArray(cloudTransactions) ? cloudTransactions : [];

    const verdict = assessCloudPayload(localTransactions.length, incomingTransactions.length);
    if (!verdict.usable) {
      console.warn("[SYNC] ignoring cloud response:", verdict.reason);
      toast({
        title: "Kept this device's records",
        description: verdict.reason,
      });
      const { accounts: a, transactions: t } = computeLedger(localAccounts, localTransactions);
      setAccounts(a);
      setTransactions(t);
      return { accounts: a, transactions: t };
    }

    const mergedAccounts = mergeById(localAccounts, incomingAccounts);
    const mergedTransactions = mergeById(localTransactions, incomingTransactions);

    if (mergedTransactions.conflicts.length > 0 || mergedAccounts.conflicts.length > 0) {
      const n = mergedTransactions.conflicts.length + mergedAccounts.conflicts.length;
      console.warn("[SYNC] conflicting records, this device's copy kept:", {
        transactions: mergedTransactions.conflicts,
        accounts: mergedAccounts.conflicts,
      });
      toast({
        title: `${n} record${n === 1 ? "" : "s"} changed on another device`,
        description: "This device's version was kept. Check those entries if the figures look off.",
      });
    }

    // Balances are always recomputed from whatever the merge produced.
    const { accounts, transactions } = computeLedger(mergedAccounts.merged, mergedTransactions.merged);
    setAccounts(accounts);
    setTransactions(transactions);
    return { accounts, transactions };
  };

  const recalculateData = (updatedAccounts: Account[], updatedTransactions: Transaction[]) => {
    // All balance arithmetic lives in @/lib/balance: integer paise so a
    // thousand rows cannot drift, and a deterministic order so entries sharing
    // a date always produce the same running balance. This used to sort on
    // date alone and add floating point rupees in place.
    const { accounts: finalAccounts, transactions: finalTransactions } =
      computeLedger(updatedAccounts, updatedTransactions);

    updatedTransactions = finalTransactions;

    setAccounts(finalAccounts);
    setTransactions(updatedTransactions);
    const storageSuffix = (user ? user.id : "guest_local") + "_" + activeBranchId;
    localStorage.setItem(`rupee_ledger_accounts_${storageSuffix}`, JSON.stringify(finalAccounts));
    localStorage.setItem(`rupee_ledger_transactions_${storageSuffix}`, JSON.stringify(updatedTransactions));

    if (user && user.authMethod !== 'guest' && cloudBackupEnabled) {
      pushSyncToCloud(user.id, finalAccounts, updatedTransactions, businessProfile, subscription, securitySettings, undefined, undefined, undefined, undefined, undefined, undefined, { deletedAccountIds: accounts.filter(a => !finalAccounts.some(n => n.id === a.id)).map(a => a.id), deletedTransactionIds: transactions.filter(t => !updatedTransactions.some(n => n.id === t.id)).map(t => t.id) }).catch(err => {
        console.error("Supabase batch sync error:", err);
        toast({ title: 'Entries saved on this device', description: 'Cloud sync failed. Keep this device copy and retry Backup Now in Settings when connected.', variant: 'destructive' });
      });
    }
  };

  const handleAccountSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name") as string;
    const type = formData.get("type") as AccountType;
    const rawBalance = parseFloat(formData.get("balance") as string) || 0;
    const balanceType = formData.get("balanceType") as "Credit" | "Debit";
    const initialBalance = balanceType === "Debit" ? -Math.abs(rawBalance) : Math.abs(rawBalance);
    const address = formData.get("address") as string || "";
    const gstin = formData.get("gstin") as string || "";
    const phone = formData.get("phone") as string || "";
    const bankName = formData.get("bankName") as string || "";
    const bankAccountNumber = formData.get("bankAccountNumber") as string || "";
    const bankIfsc = formData.get("bankIfsc") as string || "";
    const bankAccountName = formData.get("bankAccountName") as string || "";

    if (editingAccount) {
      const updatedAccounts = accounts.map(a => 
        a.id === editingAccount.id ? { ...a, name, type, initialBalance, address, gstin, phone, bankName, bankAccountNumber, bankIfsc, bankAccountName } : a
      );
      recalculateData(updatedAccounts, transactions);
        setTimeout(() => setEditingAccount(null), 100);
        toast({ title: "Account updated" });
    } else {
      const newAccount: Account = {
        id: Math.random().toString(36).substring(7),
        name,
        type,
        initialBalance,
        currentBalance: initialBalance,
        createdAt: Date.now(),
        address,
        gstin,
        phone,
        bankName,
        bankAccountNumber,
        bankIfsc,
        bankAccountName,
      };
      recalculateData([...accounts, newAccount], transactions);
      setIsNewAccountOpen(false);
      toast({ title: "Account created" });
    }
  };

  const deleteAccount = async () => {
    if (!accountToDelete) return;

    const updatedAccounts = accounts.filter(a => a.id !== accountToDelete);
    const updatedTransactions = transactions.filter(t => t.accountId !== accountToDelete);
    
    if (user && user.authMethod !== 'guest' && cloudBackupEnabled) {
      pushSyncToCloud(user.id, updatedAccounts, updatedTransactions, businessProfile, subscription, securitySettings, undefined, undefined, undefined, undefined, undefined, undefined, { deletedAccountIds: [accountToDelete], deletedTransactionIds: transactions.filter(t => t.accountId === accountToDelete).map(t => t.id) }).catch(err => {
        console.error("Supabase account deletion sync error:", err);
        // We do not toast here since it's background, or we could toast a warning.
      });
    }

    setAccounts(updatedAccounts);
    setTransactions(updatedTransactions);
    if (selectedAccountId === accountToDelete) setSelectedAccountId(null);
      setTimeout(() => setAccountToDelete(null), 100);
      toast({ title: "Account deleted" });
  };

  const handleTransactionAdd = (data: { 
    accountId: string; 
    type: TransactionType; 
    amount: number; 
    description: string; 
    date: number;
    gstEnabled?: boolean;
    gstRate?: number;
    gstType?: 'CGST+SGST' | 'IGST';
    cgst?: number;
    sgst?: number;
    igst?: number;
    taxableAmount?: number;
    invoiceNumber?: string;
    customerName?: string;
    customerGstin?: string;
    gstCalculationType?: 'including' | 'excluding';
    hsnCode?: string;
    customerAddress?: string;
    shippingAddress?: string;
  }) => {
    if (getDerivedTier(subscription) === "FREE") {
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const thisMonthTx = transactions.filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });
      if (thisMonthTx.length >= 50) {
        setUpgradeFeatureName("Unlimited Transactions");
        setUpgradeRequiredTier("MONTHLY");
        setUpgradeModalOpen(true);

        setIsNewInvoiceOpen(false);
        return;
      }
    }

    const newTx: Transaction = {
      id: Math.random().toString(36).substring(7),
      accountId: data.accountId,
      type: data.type,
      amount: data.amount,
      description: data.description,
      date: data.date,
      balanceAfter: 0,
      gstEnabled: data.gstEnabled,
      gstRate: data.gstRate,
      gstType: data.gstType,
      cgst: data.cgst,
      sgst: data.sgst,
      igst: data.igst,
      taxableAmount: data.taxableAmount,
      invoiceNumber: data.invoiceNumber,
      customerName: data.customerName,
      customerGstin: data.customerGstin,
      gstCalculationType: data.gstCalculationType,
      hsnCode: data.hsnCode,
      customerAddress: data.customerAddress,
      shippingAddress: data.shippingAddress,
    };
    recalculateData(accounts, [...transactions, newTx]);
    toast({ title: `Recorded for ${accounts.find(a => a.id === data.accountId)?.name}` });
  };

  const handleTransactionEditSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingTransaction) return;
    const formData = new FormData(e.currentTarget);
    const amount = parseFloat(formData.get("amount") as string);
    const type = formData.get("type") as TransactionType;
    const description = formData.get("description") as string;
    // The ledger can be changed too, so an entry posted to the wrong account
    // can be moved instead of deleted and re-entered. Fall back to the current
    // account if the chosen one no longer exists.
    const chosenAccountId = formData.get("accountId") as string | null;
    const accountId = chosenAccountId && accounts.some(a => a.id === chosenAccountId)
      ? chosenAccountId
      : editingTransaction.accountId;
    const movedTo = accountId !== editingTransaction.accountId
      ? accounts.find(a => a.id === accountId)?.name
      : null;

    const updatedTransactions = transactions.map(t => {
      if (t.id === editingTransaction.id) {
        let cgst = t.cgst;
        let sgst = t.sgst;
        let igst = t.igst;
        let taxableAmount = t.taxableAmount;

        if (t.gstEnabled && t.gstRate) {
          taxableAmount = Math.round((amount / (1 + t.gstRate / 100)) * 100) / 100;
          const totalGst = Math.round((amount - taxableAmount) * 100) / 100;
          if (t.gstType === 'CGST+SGST') {
            cgst = Math.round((totalGst / 2) * 100) / 100;
            sgst = Math.round((totalGst / 2) * 100) / 100;
            igst = 0;
          } else {
            cgst = 0;
            sgst = 0;
            igst = totalGst;
          }
        }

        return { 
          ...t, 
          accountId,
          amount, 
          type, 
          description,
          cgst,
          sgst,
          igst,
          taxableAmount
        };
      }
      return t;
    });

    recalculateData(accounts, updatedTransactions);
      setTimeout(() => setEditingTransaction(null), 100);
      toast(movedTo
        ? { title: "Entry updated", description: `Moved to ${movedTo}. Both ledger balances are recalculated.` }
        : { title: "Entry updated" });
  };

  const deleteTransaction = async () => {
    if (!transactionToDelete) return;

    const updatedTransactions = transactions.filter(t => t.id !== transactionToDelete);

    recalculateData(accounts, updatedTransactions);
      setTimeout(() => setTransactionToDelete(null), 100);
      toast({ title: "Transaction deleted" });
  };

  const handleClearAllData = async () => {
    if (user && user.authMethod !== 'guest') {
      try {
        await pushSyncToCloud(user.id, [], [], businessProfile, subscription, securitySettings, undefined, undefined, undefined, undefined, undefined, undefined, { deletedAccountIds: accounts.map(a => a.id), deletedTransactionIds: transactions.map(t => t.id) });
      } catch (err) {
        console.error("Supabase clear all data error:", err);
        toast({ title: "Cloud Clear Failed", description: "Could not clear all records from cloud.", variant: "destructive" });
      }
    }

    setAccounts([]);
    setTransactions([]);
    setSelectedAccountId(null);
    const storageSuffix = (user ? user.id : "guest_local") + "_" + activeBranchId;
    localStorage.removeItem(`rupee_ledger_accounts_${storageSuffix}`);
    localStorage.removeItem(`rupee_ledger_transactions_${storageSuffix}`);
    setActiveTab("dashboard");
    setIsClearDataAlertOpen(false);
    toast({ title: "All data cleared successfully" });
  };

  const handleCloudBackupNow = async () => {
    if (!user || user.authMethod === 'guest') {
      toast({ title: 'Sign in to back up', description: 'Guest records can be exported to a backup file.', variant: 'destructive' });
      return;
    }
    if (backupInFlight.current) return;
    backupInFlight.current = true;
    setBackupBusy(true);
    try {
      const payload = { accounts, transactions, clients, inventory, invoices, expenses, recurringTemplates, receipts, businessProfile };
      const saved = await saveCloudBackup(backupScope, await getAuthToken(), payload);
      backupStatus(cloudBackupAtKey, saved.created_at || new Date().toISOString());
      backupStatus(cloudBackupErrorKey, null);
      lastCloudPayload.current = backupScope + JSON.stringify(payload);
      setBackupRevision(v => v + 1);
      toast({ title: 'Cloud backup verified', description: `${saved.transaction_count.toLocaleString('en-IN')} ledger entries across ${saved.account_count} accounts saved. The recovery history is updated.` });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Cloud backup was not confirmed. Retry when connected.';
      backupStatus(cloudBackupErrorKey, message);
      setBackupRevision(v => v + 1);
      toast({ title: 'Backup failed', description: message, variant: 'destructive' });
    } finally { backupInFlight.current = false; setBackupBusy(false); }
  };

  const handleExportData = () => {
    const data = { 
      accounts, 
      transactions,
      clients,
      inventory,
      invoices,
      expenses,
      recurringTemplates,
      receipts,
      businessProfile
      // No `subscription` (licence key) and no `securitySettings` (app-lock PIN):
      // a file the user downloads and stores somewhere must never hold credentials.
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rupee-ledger-backup-${format(new Date(), "yyyy-MM-dd")}.json`;
    link.click();
    toast({ title: "Backup file downloaded" });
  };


  const handleRestoreAutoBackup = async () => {
    const backupDataString = (await readDeviceBackups(`${LOCAL_BACKUP_SLOTS_KEY}_${backupScope}`))[0]?.data || null;
    if (!backupDataString) {
      toast({ title: "No Auto-Backup Found", description: "There is no recent auto-backup available on this device.", variant: "destructive" });
      return;
    }
    
    try {
      const parsed = JSON.parse(backupDataString);
      if (parsed && Array.isArray(parsed.accounts)) {
        setAccounts(parsed.accounts || []);
        setTransactions(parsed.transactions || []);
        setClients(parsed.clients || []);
        setInventory(parsed.inventory || []);
        setInvoices(parsed.invoices || []);
        setExpenses(parsed.expenses || []);
        setRecurringTemplates(parsed.recurringTemplates || []);
        setReceipts(parsed.receipts || []);
        
        toast({ 
          title: "Auto-Backup Restored", 
          description: `Successfully restored ${parsed.accounts.length} accounts.`
        });
        
        // Push the restored data to the cloud
        if (user && user.authMethod !== 'guest') {
           pushSyncToCloud(
              user.id, parsed.accounts || [], parsed.transactions || [], businessProfile,
              subscription, securitySettings, parsed.clients || [], parsed.inventory || [],
              parsed.invoices || [], parsed.expenses || [], parsed.recurringTemplates || [], parsed.receipts || []
           ).catch(console.error);
        }
      }
    } catch (e) {
      toast({ title: "Restore Failed", description: "The auto-backup data is corrupted.", variant: "destructive" });
    }
  };

  /**
   * Applies a dated snapshot chosen from the cloud recovery history.
   *
   * Only reached after the preview dialog has been confirmed, so this does not
   * ask again. Balances are recomputed from the restored entries rather than
   * taken from the snapshot, since a snapshot written before the balance fix
   * may carry figures that never agreed with its own rows.
   */
  const applyRestoredSnapshot = (payload: any) => {
    const restoredAccounts: Account[] = Array.isArray(payload?.accounts) ? payload.accounts : [];
    const restoredTransactions: Transaction[] = Array.isArray(payload?.transactions) ? payload.transactions : [];

    if (payload?.businessProfile) setBusinessProfile(payload.businessProfile);
    // `subscription` and `securitySettings` in a snapshot are IGNORED, including in
    // older snapshots that still carry them: a stored file must not be able to set
    // the plan, the licence key or the app-lock PIN.
    if (Array.isArray(payload?.clients)) setClients(payload.clients);
    if (Array.isArray(payload?.inventory)) setInventory(payload.inventory);
    if (Array.isArray(payload?.invoices)) setInvoices(payload.invoices);
    if (Array.isArray(payload?.expenses)) setExpenses(payload.expenses);
    if (Array.isArray(payload?.recurringTemplates)) setRecurringTemplates(payload.recurringTemplates);
    if (Array.isArray(payload?.receipts)) setReceipts(payload.receipts);

    // Recomputes balances, writes to this device, and pushes to the cloud.
    recalculateData(restoredAccounts, restoredTransactions);

    toast({
      title: "Backup restored",
      description: `${restoredTransactions.length.toLocaleString("en-IN")} entries across ${restoredAccounts.length} account${restoredAccounts.length === 1 ? "" : "s"} are now on this device.`,
    });
  };

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
          recalculateData(parsed.accounts, parsed.transactions);
          
          if (parsed.clients) setClients(parsed.clients);
          if (parsed.inventory) setInventory(parsed.inventory);
          if (parsed.invoices) setInvoices(parsed.invoices);
          if (parsed.expenses) setExpenses(parsed.expenses);
          if (parsed.recurringTemplates) setRecurringTemplates(parsed.recurringTemplates);
          if (parsed.receipts) setReceipts(parsed.receipts);
          if (parsed.businessProfile) setBusinessProfile(parsed.businessProfile);
          // `subscription` and `securitySettings` are never read from a file, so a
          // hand-edited backup cannot grant a plan or switch the app lock off.
          // (Older exports may still contain them; they are simply ignored.)

          toast({
            title: "Backup Restored Successfully",
            description: `Imported ${parsed.accounts.length} accounts, transactions, and business records. Your plan and app lock are not part of a backup file and were left as they are.`
          });
        } else {
          throw new Error("Invalid backup file format. Must contain accounts and transactions arrays.");
        }
      } catch (err) {
        console.error("Backup import error:", err);
        toast({ 
          title: "Import Failed", 
          description: err instanceof Error ? err.message : "Invalid JSON file.", 
          variant: "destructive" 
        });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);
  const totalBalance = accounts.reduce((sum, a) => sum + a.currentBalance, 0);
  
  const analyticsData = useMemo(() => {
    const monthsData: { [key: string]: { month: string; income: number; expenses: number; net: number; sortKey: number } } = {};
    
    // Group transactions by month for the last 6 months
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const monthLabel = format(d, "MMM yyyy");
      const sortKey = d.getFullYear() * 100 + d.getMonth();
      monthsData[monthLabel] = {
        month: monthLabel,
        income: 0,
        expenses: 0,
        net: 0,
        sortKey
      };
    }

    const filteredTransactions = analyticsAccountId === "all"
      ? transactions
      : transactions.filter(t => t.accountId === analyticsAccountId);

    filteredTransactions.forEach(t => {
      const date = new Date(t.date);
      const monthLabel = format(date, "MMM yyyy");
      if (monthsData[monthLabel]) {
        if (t.type === 'Credit') {
          monthsData[monthLabel].income += t.amount;
        } else {
          monthsData[monthLabel].expenses += t.amount;
        }
      }
    });

    return Object.values(monthsData)
      .map(item => ({
        ...item,
        net: item.income - item.expenses
      }))
      .sort((a, b) => a.sortKey - b.sortKey);
  }, [transactions, analyticsAccountId]);

  const handleExportExcel = () => {
    if (!selectedAccount) return;
    
    const headers = ["Date", "Description / Narration", "Type", "Amount (INR)", "Running Balance (INR)"];
    
    const rows = accountTransactions.map(t => [
      format(t.date, "yyyy-MM-dd"),
      `"${t.description.replace(/"/g, '""')}"`,
      t.type,
      t.amount,
      t.balanceAfter
    ]);
    
    const csvContent = "\uFEFF" + [
      headers.join(","),
      ...rows.map(r => r.join(","))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedAccount.name.toLowerCase().replace(/\s+/g, "-")}-ledger-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    toast({ title: "Excel (CSV) Exported", description: "Ledger spreadsheet downloaded successfully." });
  };

  const accountTransactions = useMemo(() => {
    let filtered = transactions.filter(t => t.accountId === selectedAccountId);

    if (ledgerSearch.trim() !== "") {
      const query = ledgerSearch.toLowerCase();
      filtered = filtered.filter(t => 
        t.description.toLowerCase().includes(query) ||
        t.amount.toString().includes(query) ||
        t.type.toLowerCase().includes(query)
      );
    }

    if (ledgerStartDate !== "") {
      const startMs = new Date(ledgerStartDate).setHours(0, 0, 0, 0);
      filtered = filtered.filter(t => t.date >= startMs);
    }

    if (ledgerEndDate !== "") {
      const endMs = new Date(ledgerEndDate).setHours(23, 59, 59, 999);
      filtered = filtered.filter(t => t.date <= endMs);
    }

    return filtered.sort((a, b) => b.date - a.date);
  }, [transactions, selectedAccountId, ledgerSearch, ledgerStartDate, ledgerEndDate]);

  const todayStats = useMemo(() => {
    return transactions
      .filter(t => isSameDay(new Date(t.date), new Date()))
      .reduce((acc, t) => {
        if (t.type === 'Credit') acc.credit += t.amount;
        else acc.debit += t.amount;
        return acc;
      }, { credit: 0, debit: 0 });
  }, [transactions]);

  if (!isLoaded) {
    return (
      <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-sand-950 text-sand-50">
        <div className="flex flex-col items-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 shadow-lg ring-1 ring-teal-500/20">
            <span className="text-3xl font-extrabold text-primary-foreground">₹</span>
          </div>
          <p className="text-sm font-medium text-sand-400">Loading RupeeLedger…</p>
          {/* A determinate-looking sliver reads as progress; a pulsing block reads as a stall. */}
          <div className="mt-4 h-0.5 w-32 overflow-hidden rounded-full bg-sand-800">
            <div className="h-full w-1/3 animate-[shimmer_1.2s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-teal-500 to-transparent" />
          </div>
        </div>
      </div>
    );
  }

  if (showLanding) {
    return <LandingPage onLoginClick={() => setShowLanding(false)} />;
  }

  if (showLogin) {
    const appQrUrl = typeof window !== "undefined" ? generateQrDataUrl(window.location.origin, 112) : "";
    return (
      <>
      <div className="fixed inset-0 z-[10000] flex overflow-y-auto bg-[#f8f9fa] text-slate-900 animate-in fade-in duration-300">
        <Toaster />

        {/* Left GoGSTBill-style Emerald & Navy Brand Panel */}
        <div className="hidden lg:flex lg:w-[46%] flex-col justify-between bg-gradient-to-br from-[#047857] via-[#059669] to-[#0f2942] p-10 text-white relative overflow-hidden">
          <div className="relative z-10 space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center border border-white/20">
                <span className="text-2xl font-extrabold">₹</span>
              </div>
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight">RupeeLedger GST Pro</h2>
                <p className="text-xs text-emerald-100">Complete GST Billing, Inventory, Khata &amp; E-Invoicing</p>
              </div>
            </div>

            <div className="space-y-3 pt-4">
              <p className="text-2xl font-bold leading-snug">
                Fast, GST-Compliant Billing &amp; Accounting Built for Indian Businesses
              </p>
              <ul className="space-y-2 text-sm text-emerald-50/90">
                <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-amber-300" /> 15+ Invoice Templates, Thermal POS &amp; UPI QR</li>
                <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-amber-300" /> 1-Click E-Invoice (IRN), E-Way Bill &amp; GSTR-1/2B/3B</li>
                <li className="flex items-center gap-2"><CheckCircle className="h-4 w-4 text-amber-300" /> Batch, Serial, BOM, Staff Permissions &amp; Cheque Print</li>
              </ul>
            </div>
          </div>

          <div className="relative z-10 rounded-2xl bg-white/10 backdrop-blur border border-white/20 p-5 flex items-center gap-4">
            {appQrUrl && (
              <img src={appQrUrl} alt="Open Mobile App QR" className="h-24 w-24 rounded-xl bg-white p-1.5 shrink-0" />
            )}
            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-300">Scan QR Code to Open Mobile App</p>
              <p className="text-xs text-emerald-50/90">Install as PWA or access anytime on Android, iOS &amp; Desktop with instant cloud sync.</p>
            </div>
          </div>
        </div>

        {/* Right Login Card */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 overflow-y-auto">
          <div className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-7 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-extrabold text-xl">₹</div>
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900">Login</h1>
                  <p className="text-xs text-slate-500">Access your RupeeLedger GST workspace</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLanding(true)}
                className="text-xs font-semibold text-emerald-700 hover:underline flex items-center gap-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Features &amp; Tools
              </button>
            </div>

            {/* 5 Auth Mode Tabs including Staff User ID */}
            <div role="tablist" aria-label="Authentication method" className="grid grid-cols-5 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
              {(["phone", "whatsapp", "email", "google", "userid"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={loginTab === tab}
                  onClick={() => {
                    setLoginTab(tab);
                    setOtpSent(false);
                    setWhatsappOtpSent(false);
                  }}
                  className={`rounded py-1.5 text-[11px] font-semibold transition-all ${
                    loginTab === tab
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-white/60"
                  }`}
                >
                  {tab === 'whatsapp' ? 'WhatsApp' : tab === 'userid' ? 'User ID' : tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="space-y-4 pt-1">
              {loginTab === "google" && (
                <div className="space-y-4 flex flex-col items-center py-3">
                  <p className="text-xs text-center text-slate-500 leading-relaxed">
                    Sign in with Google for automatic cloud database sync and multi-branch access.
                  </p>
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="w-full flex items-center justify-center gap-3 bg-white text-slate-900 font-bold hover:bg-slate-50 active:scale-[0.98] transition-all h-11 px-4 rounded-lg shadow-sm border border-slate-300"
                  >
                    <svg className="h-5 w-5" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    Sign in with Google
                  </button>
                </div>
              )}

              {loginTab === "phone" && (
                <div className="space-y-3">
                  {!otpSent ? (
                    <>
                      <Label htmlFor="phoneLogin" className="text-xs text-slate-600">Mobile Number *</Label>
                      <div className="flex gap-2">
                        <span className="flex items-center justify-center bg-slate-100 border border-slate-300 text-sm font-semibold rounded-lg px-3 h-11 shrink-0">+91</span>
                        <Input
                          id="phoneLogin"
                          type="tel"
                          maxLength={10}
                          placeholder="Enter 10-digit mobile number"
                          className="h-11"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        />
                      </div>
                      <Button type="button" onClick={handleSendOTP} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                        Login with SMS OTP
                      </Button>
                    </>
                  ) : (
                    <>
                      <Label htmlFor="otpCode" className="text-xs text-slate-600">Enter 6-Digit OTP</Label>
                      {generatedOtp && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-center">
                          <p className="text-[10px] text-amber-700">Demo OTP</p>
                          <p className="text-xl font-mono font-bold text-amber-900 tracking-widest">{generatedOtp}</p>
                        </div>
                      )}
                      <Input
                        id="otpCode"
                        type="text"
                        maxLength={6}
                        placeholder="xxxxxx"
                        className="text-center font-mono tracking-widest text-lg h-11"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      />
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" onClick={() => setOtpSent(false)} className="flex-1 h-11">Back</Button>
                        <Button type="button" onClick={handleVerifyOTP} className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">Verify &amp; Login</Button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {loginTab === "whatsapp" && (
                <div className="space-y-3">
                  {!whatsappOtpSent ? (
                    <>
                      <Label htmlFor="whatsappLogin" className="text-xs text-slate-600">WhatsApp Number *</Label>
                      <div className="flex gap-2">
                        <span className="flex items-center justify-center bg-slate-100 border border-slate-300 text-sm font-semibold rounded-lg px-3 h-11 shrink-0">+91</span>
                        <Input
                          id="whatsappLogin"
                          type="tel"
                          maxLength={10}
                          placeholder="9876543210"
                          className="h-11"
                          value={whatsappInput}
                          onChange={(e) => setWhatsappInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
                        />
                      </div>
                      <Button type="button" onClick={handleSendWhatsappOTP} disabled={whatsappOtpLoading} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                        {whatsappOtpLoading ? 'Sending...' : 'Send WhatsApp OTP'}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Label htmlFor="whatsappOtpCode" className="text-xs text-slate-600">Enter 6-Digit WhatsApp OTP</Label>
                      {whatsappGeneratedOtp && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-center">
                          <p className="text-[10px] text-amber-700">Demo OTP</p>
                          <p className="text-xl font-mono font-bold text-amber-900 tracking-widest">{whatsappGeneratedOtp}</p>
                        </div>
                      )}
                      <Input
                        id="whatsappOtpCode"
                        type="text"
                        maxLength={6}
                        placeholder="xxxxxx"
                        className="text-center font-mono tracking-widest text-lg h-11"
                        value={whatsappOtpInput}
                        onChange={(e) => setWhatsappOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      />
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" onClick={() => { setWhatsappOtpSent(false); setWhatsappOtpInput(''); }} className="flex-1 h-11">Back</Button>
                        <Button type="button" onClick={handleVerifyWhatsappOTP} disabled={whatsappOtpLoading} className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                          {whatsappOtpLoading ? 'Verifying...' : 'Verify & Login'}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {loginTab === "email" && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      className="text-[11px] text-emerald-700 underline underline-offset-2"
                      onClick={() => { setEmailLoginMode(emailLoginMode === 'otp' ? 'password' : 'otp'); setEmailOtpSent(false); setEmailOtpInput(''); }}
                    >
                      {emailLoginMode === 'otp' ? 'Use password instead' : 'Use OTP instead (no password)'}
                    </button>
                  </div>
                  {emailLoginMode === 'otp' ? (
                    !emailOtpSent ? (
                      <>
                        <Label htmlFor="emailOtpAddr" className="text-xs text-slate-600">Email Address</Label>
                        <Input
                          id="emailOtpAddr"
                          type="email"
                          placeholder="name@company.com"
                          className="h-11"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSendEmailOtp()}
                        />
                        <Button type="button" onClick={handleSendEmailOtp} disabled={emailOtpLoading} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                          {emailOtpLoading ? 'Sending...' : 'Send OTP to Email'}
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-slate-500">OTP sent to <span className="font-semibold text-slate-800">{emailInput}</span></p>
                        <Input
                          id="emailOtpCode"
                          type="text"
                          maxLength={6}
                          placeholder="xxxxxx"
                          className="text-center font-mono tracking-widest text-lg h-11"
                          value={emailOtpInput}
                          onChange={(e) => setEmailOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          onKeyDown={(e) => e.key === 'Enter' && handleVerifyEmailOtp()}
                        />
                        <div className="flex gap-2">
                          <Button type="button" variant="outline" onClick={() => { setEmailOtpSent(false); setEmailOtpInput(''); }} className="flex-1 h-11">Back</Button>
                          <Button type="button" onClick={handleVerifyEmailOtp} disabled={emailOtpLoading} className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                            {emailOtpLoading ? 'Verifying...' : 'Verify & Login'}
                          </Button>
                        </div>
                      </>
                    )
                  ) : (
                    <form onSubmit={handleEmailLogin} className="space-y-3">
                      <div className="space-y-1">
                        <Label htmlFor="emailInput" className="text-xs text-slate-600">Email Address</Label>
                        <Input id="emailInput" type="email" required placeholder="name@company.com" className="h-11" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} />
                      </div>
                      <div className="space-y-1 relative">
                        <Label htmlFor="passInput" className="text-xs text-slate-600">Password</Label>
                        <Input id="passInput" type={showPassword ? "text" : "password"} required placeholder="••••••••" className="h-11 pr-10" value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-7 text-slate-400 hover:text-slate-700">
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <Button type="submit" className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">Log In / Create Account</Button>
                    </form>
                  )}
                </div>
              )}

              {loginTab === "userid" && (
                <form onSubmit={handleStaffLogin} className="space-y-3">
                  <p className="text-xs text-slate-500">Sign in using a Staff User ID created under Staff &amp; Audit Logs.</p>
                  <div className="space-y-1">
                    <Label htmlFor="staffUid" className="text-xs text-slate-600">Staff User ID *</Label>
                    <Input id="staffUid" placeholder="e.g. rahul_bill" className="h-11 font-mono" value={staffUserIdInput} onChange={(e) => setStaffUserIdInput(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="staffPwd" className="text-xs text-slate-600">Password *</Label>
                    <Input id="staffPwd" type="password" placeholder="••••••••" className="h-11" value={staffPasswordInput} onChange={(e) => setStaffPasswordInput(e.target.value)} />
                  </div>
                  <Button type="submit" className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">Login using User ID</Button>
                </form>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                <input type="checkbox" checked={rememberDevice} onChange={(e) => setRememberDevice(e.target.checked)} className="accent-emerald-600" />
                Remember me on this device
              </label>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400">
              <div className="flex-1 border-t border-slate-200" /> OR <div className="flex-1 border-t border-slate-200" />
            </div>

            <Button
              variant="outline"
              onClick={async () => {
                const profile: UserProfile = {
                  id: 'guest_local',
                  name: "Business Owner (Local)",
                  authMethod: 'guest',
                  createdAt: Date.now()
                };
                setActiveStaff(null);
                setUser(profile);
                await loadLocalStorageData('guest_local');
                setShowLogin(false);
                setIsLoaded(true);
                if (rememberDevice) localStorage.setItem("rupee_ledger_user", JSON.stringify(profile));
              }}
              className="w-full border-blue-600 text-blue-700 hover:bg-blue-50 font-semibold h-10 text-xs"
            >
              Open Instant Workspace (Offline / Free Plan)
            </Button>

            <div className="text-center pt-1">
              <button type="button" onClick={() => setShowLanding(true)} className="text-xs text-slate-500 hover:text-emerald-700">
                ← Back to RupeeLedger Home &amp; All 62+ Features
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-4">Copyright © {new Date().getFullYear()} RupeeLedger GST Pro. All rights reserved.</p>
        </div>
      </div>

      {/* Guest Account Upgrade Modal */}
      {showGuestUpgradeModal && (
        <div className="fixed inset-0 z-[20000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-sand-900 border border-warning/30 rounded-2xl shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="h-14 w-14 rounded-full bg-warning/10 border border-warning/30 flex items-center justify-center">
                <span className="text-2xl">🔒</span>
              </div>
              <h2 className="text-lg font-bold text-white">Account Upgrade Required</h2>
              <p className="text-xs text-sand-400 leading-relaxed">
                Your 7-day guest plan has expired. Link your email to continue accessing your ledger and save your data permanently to the cloud.
              </p>
            </div>

            {!guestUpgradeOtpSent ? (
              <div className="space-y-3">
                <Label className="text-xs text-sand-300">Your Email Address</Label>
                <Input
                  type="email"
                  placeholder="name@company.com"
                  className="bg-sand-950 border-sand-700 text-white h-11"
                  value={guestUpgradeEmail}
                  onChange={(e) => setGuestUpgradeEmail(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendGuestUpgradeOtp()}
                  autoFocus
                />
                <Button
                  onClick={handleSendGuestUpgradeOtp}
                  disabled={guestUpgradeLoading}
                  className="w-full h-11 bg-warning hover:bg-warning text-black font-bold"
                >
                  {guestUpgradeLoading ? 'Sending...' : 'Send OTP & Link Account'}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-sand-400">OTP sent to <span className="text-white font-semibold">{guestUpgradeEmail}</span></p>
                {guestUpgradeDevOtp && (
                  <div className="bg-sand-800 rounded-lg p-3 text-center">
                    <p className="text-[10px] text-sand-400 mb-1">Demo OTP</p>
                    <p className="text-2xl font-mono font-bold text-warning tracking-widest">{guestUpgradeDevOtp}</p>
                  </div>
                )}
                <Label className="text-xs text-sand-300">Enter 6-Digit OTP</Label>
                <Input
                  type="text"
                  maxLength={6}
                  placeholder="xxxxxx"
                  className="bg-sand-950 border-sand-700 text-white text-center font-mono tracking-widest text-lg h-11"
                  value={guestUpgradeOtp}
                  onChange={(e) => setGuestUpgradeOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => e.key === 'Enter' && handleVerifyGuestUpgrade()}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => { setGuestUpgradeOtpSent(false); setGuestUpgradeOtp(''); }} className="flex-1 h-11 bg-transparent border-sand-700 hover:text-white text-xs">Back</Button>
                  <Button onClick={handleVerifyGuestUpgrade} disabled={guestUpgradeLoading} className="flex-1 h-11 bg-warning hover:bg-warning text-black font-bold">
                    {guestUpgradeLoading ? 'Linking...' : 'Verify & Link'}
                  </Button>
                </div>
                <button type="button" className="text-[11px] text-muted-foreground w-full text-center" onClick={handleSendGuestUpgradeOtp}>Resend OTP</button>
              </div>
            )}
          </div>
        </div>
      )}
      </>
    );
  }

  if (isLocked && isLoaded) {
    return (
      <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-sand-950 text-sand-100 animate-in fade-in duration-300">
        <Toaster />
        <div className="w-full max-w-md p-8 flex flex-col items-center text-center space-y-8">
          {/* Logo / Brand */}
          <div className="flex flex-col items-center space-y-3 animate-bounce">
            <div className="h-16 w-16 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/30 border border-primary/20">
              <span className="text-3xl font-extrabold text-white">₹</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">RupeeLedger</h1>
              <p className="text-xs text-muted-foreground/80 mt-0.5">Commercial Grade Privacy Ledger</p>
            </div>
          </div>

          <div className="space-y-3 w-full">
            <p className="text-sm font-semibold tracking-wide uppercase text-primary">Ledger Secured</p>
            <h2 className="text-lg text-sand-300">Enter PIN to Unlock</h2>
            
            {/* Visual PIN Dots */}
            <div className="flex justify-center gap-4 py-4">
              {[0, 1, 2, 3].map((index) => (
                <div 
                  key={index}
                  className={`h-4 w-4 rounded-full border border-primary/50 transition-all duration-150 ${
                    index < pinInput.length ? "bg-primary scale-110 shadow-lg shadow-primary/50" : "bg-transparent"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* On-screen Numeric keypad */}
          <div className="grid grid-cols-3 gap-4 w-full max-w-[280px]">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleKeyPress(num)}
                className="h-14 w-14 rounded-full bg-sand-900 border border-sand-800 flex items-center justify-center text-xl font-bold hover:bg-sand-800 hover:border-sand-700 active:scale-95 transition-all duration-100"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPinInput("")}
              className="h-14 w-14 rounded-full flex items-center justify-center text-xs font-semibold hover:text-primary active:scale-95 transition-all"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleKeyPress("0")}
              className="h-14 w-14 rounded-full bg-sand-900 border border-sand-800 flex items-center justify-center text-xl font-bold hover:bg-sand-800 hover:border-sand-700 active:scale-95 transition-all duration-100"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="h-14 w-14 rounded-full flex items-center justify-center text-xs font-semibold hover:text-destructive active:scale-95 transition-all"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isTrialExpired && isLoaded) {
    return (
      <div className="fixed inset-0 z-[15000] flex flex-col items-center justify-center bg-sand-950 text-sand-100 animate-in fade-in duration-300">
        <Toaster />
        <div className="w-full max-w-md p-8 flex flex-col items-center text-center space-y-6 bg-sand-900 border border-destructive/30/20 rounded-3xl shadow-2xl">
          {/* Logo / Expiry Icon */}
          <div className="flex flex-col items-center space-y-3">
            <div className="h-16 w-16 bg-destructive/10/10 rounded-2xl flex items-center justify-center border border-destructive/30/30">
              <span className="text-3xl">⚠️</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Free Trial Expired</h1>
              <p className="text-xs text-sand-400 mt-1">Your 7-day free trial usage period has ended.</p>
            </div>
          </div>

          <div className="w-full space-y-4 pt-4 border-t border-sand-800">
            <div className="bg-sand-950 rounded-xl p-4 text-left border border-sand-800 space-y-2">
              <p className="text-xs font-semibold text-sand-400 uppercase tracking-widest">Select a Subscription Plan</p>
              <div className="flex justify-between items-center text-sm py-1 border-b border-sand-900">
                <span className="text-sand-300">Monthly Pro License</span>
                <span className="font-bold text-white">₹199 / month</span>
              </div>
              <div className="flex justify-between items-center text-sm py-1">
                <span className="text-sand-300">Annual Pro License</span>
                <span className="font-bold text-warning">₹1,999 / year</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button 
                onClick={() => handleBuyLicenseKey("monthly")}
                className="h-11 bg-sand-950 border border-sand-800 hover:bg-sand-900 text-white font-bold"
              >
                Buy Monthly
              </Button>
              <Button 
                onClick={() => handleBuyLicenseKey("annual")}
                className="h-11 bg-warning hover:bg-warning text-black font-bold"
              >
                Buy Annual
              </Button>
            </div>
          </div>

          <div className="w-full space-y-3 pt-4 border-t border-sand-800">
            <Label className="text-xs text-left block text-sand-300">Already have an Activation Key?</Label>
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="RL-PRO-XXXX-XXXX-XXXX"
                className="bg-sand-950 border-sand-800 text-white font-mono tracking-wider text-xs h-11"
                value={licenseInput}
                onChange={(e) => setLicenseInput(e.target.value)}
              />
              <Button 
                onClick={handleActivateKey}
                className="h-11 px-4 bg-sand-800 hover:bg-sand-800 border border-sand-700 text-white font-bold text-xs"
              >
                Activate
              </Button>
            </div>
          </div>

          <div className="w-full pt-4 border-t border-sand-800 text-sand-400 space-y-1">
            <p className="text-[10px] font-bold tracking-widest uppercase text-sand-500">Support & Inquiries</p>
            <p className="text-xs font-semibold text-sand-300">Owner: L.ASHOK KUMAR, COIMBATORE</p>
            <p className="text-xs">Mobile: <a href="tel:+919791335351" className="text-warning font-bold hover:underline">9791335351</a></p>
          </div>

          <div className="w-full pt-2">
            <button 
              onClick={handleLogout}
              className="text-xs text-sand-400 hover:text-white underline transition-all"
            >
              Sign Out & Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const knownBranches = businessProfile.branches || [{ id: 'hq', name: 'HQ / Main Branch' }];
  const visibleBranches = [...knownBranches];
  for (const id of deviceBranches(localStorage, user?.id || 'guest_local')) {
    if (!visibleBranches.some(b => b.id === id)) visibleBranches.push({ id, name: id === 'hq' ? 'HQ / Main Branch' : `Device branch ${id.slice(7)}` });
  }
  if (!visibleBranches.some(b => b.id === activeBranchId)) visibleBranches.push({ id: activeBranchId, name: `Current branch (${activeBranchId})` });
  const branchSelect = (
      <Select value={activeBranchId} onValueChange={(val) => {
        if (val === 'new_branch') {
          handleFeatureAccess("Multi-Branch Support", "YEARLY", () => {
            const newName = prompt("Enter new branch name (e.g., 'Retail Store', 'Warehouse'):");
            if (newName) {
              const newId = 'branch_' + Date.now();
              const currentBranches = businessProfile.branches || [{id: 'hq', name: 'HQ / Main Branch'}];
              const updatedBranches = [...currentBranches, {id: newId, name: newName}];
              const updatedProfile = {...businessProfile, branches: updatedBranches};
              setBusinessProfile(updatedProfile);
              localStorage.setItem("rupee_ledger_business_profile", JSON.stringify(updatedProfile));
              window.location.href = `/?branch=${newId}`;
            }
          });
        } else {
          handleBranchChange(val);
        }
      }}>
        <SelectTrigger className="w-full md:w-auto md:min-w-[200px] h-9 bg-card" aria-label="Branch">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-credit" aria-hidden></div>
            <SelectValue placeholder="Select Branch" />
          </div>
        </SelectTrigger>
        <SelectContent>
          {visibleBranches.map(b => (
            <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
          ))}
          <SelectItem value="new_branch" className="text-primary font-semibold">+ Add New Branch</SelectItem>
        </SelectContent>
      </Select>
  );

  const paletteItems: PaletteItem[] = [
    ...NAV_GROUPS.flatMap((g) =>
      g.items.map((item) => ({
        id: `nav-${item.label}`,
        label: item.label,
        group: "Go to",
        icon: item.icon,
        keywords: item.keywords,
        run: () => (item.tab ? setActiveTab(item.tab) : setIsDailyReportOpen(true)),
      })),
    ),
    { id: "nav-settings", label: "Settings", group: "Go to", icon: SettingsIcon, keywords: "profile backup security subscription", run: () => setActiveTab("settings") },
    {
      id: "act-entry", label: "Post a new entry", group: "Actions", icon: Plus, keywords: "transaction credit debit add record",
      run: () => {
        setActiveTab("dashboard");
        setTimeout(() => {
          const el = document.getElementById("entry-form");
          el?.scrollIntoView({ behavior: "smooth", block: "start" });
          el?.querySelector<HTMLElement>("input, textarea, button[role=combobox]")?.focus();
        }, 80);
      },
    },
    { id: "act-ledger", label: "Add a ledger", group: "Actions", icon: UserPlus, keywords: "account customer party new", run: () => { setNewAccountContext("company"); setIsNewAccountOpen(true); } },
    { id: "act-theme", label: theme.resolved === "dark" ? "Switch to light theme" : "Switch to dark theme", group: "Actions", icon: theme.resolved === "dark" ? Sun : Moon, keywords: "dark mode night appearance", run: theme.toggle },
    ...ERP_SECTIONS.map((s) => ({
      id: `erp-${s}`, label: ERP_SECTION_LABELS[s], group: "Stock & orders", icon: Boxes, keywords: "erp inventory",
      run: () => { setErpSectionState(s); setActiveTabState("erp"); writeUrlParams({ tab: "erp", erp: s }); },
    })),
    ...accounts.map((acc) => ({
      id: `acc-${acc.id}`,
      label: acc.name,
      group: "Ledgers",
      icon: History,
      hint: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(acc.currentBalance),
      keywords: `${acc.type} ${acc.phone || ""} ${acc.gstin || ""}`,
      run: () => { setSelectedAccountId(acc.id); setActiveTab("ledger"); },
    })),
    ...(user ? [{ id: "act-logout", label: "Sign out", group: "Actions", icon: LogOut, keywords: "logout exit", run: handleLogout }] : []),
  ];

  return (
    <div className="min-h-screen flex flex-col no-print bg-background text-foreground">
      <Toaster />
      <CommandPalette open={isCommandOpen} onOpenChange={setIsCommandOpen} items={paletteItems} />
      <MobileTabBar active={activeTab} onChange={setActiveTab} onSearch={() => setIsCommandOpen(true)} />

      {/* GoGSTBill-style Emerald Top Header Bar + 9-Tab Horizontal Navigation Bar */}
      <GoGstHeaderNav
        activeTab={activeTab}
        onNavigate={(t) => setActiveTab(t as AppTab)}
        onQuickCreateDoc={triggerQuickCreateDoc}
        onOpenCommand={() => setIsCommandOpen(true)}
        onOpenDailyReport={() => setIsDailyReportOpen(true)}
        businessProfile={businessProfile}
        user={user}
        activeStaff={activeStaff}
        financialYear={suiteState.suiteSettings.financialYear}
        onChangeFY={(fy) =>
          updateSuite((prev) => ({
            ...prev,
            suiteSettings: { ...prev.suiteSettings, financialYear: fy },
          }))
        }
        branchSelect={branchSelect}
        themeResolved={theme.resolved}
        onToggleTheme={theme.toggle}
        onLogout={handleLogout}
        lowStockCount={inventory.filter((i) => i.currentStock <= (suiteState.productMeta[i.id]?.lowStockAlert ?? 5)).length}
        overdueCount={suiteState.documents.filter((d) => d.status !== "cancelled" && d.status !== "draft" && d.total - d.paidAmount > 0.01).length}
        recentLogs={suiteState.activityLogs}
        driveCount={suiteState.goDriveFiles.length}
        planName={subscription.plan || "Free Plan"}
      />

      <div className="flex flex-1">
        <main className="flex-1 min-w-0 relative pb-tabbar">
          <h1 className="sr-only">{TAB_TITLES[activeTab]}</h1>
          <div className="px-4 py-5 md:px-8 md:py-6 max-w-[1480px] mx-auto">
          <div className="md:hidden mb-5">{branchSelect}</div>

          {activeTab === "dashboard" && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">{format(new Date(), "EEEE, d MMMM")}</p>
                  <h2 className="font-headline text-3xl md:text-4xl font-semibold mt-0.5">{greeting()}{user?.name && user.authMethod !== "guest" ? `, ${user.name.split(" ")[0]}` : ""}</h2>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <Button variant="outline" onClick={() => setIsDailyReportOpen(true)} className="flex-1 sm:flex-none">
                    <CalendarDays className="mr-2 h-4 w-4" /> Daily report
                  </Button>
                  <Button onClick={() => { setNewAccountContext('company'); setIsNewAccountOpen(true); }} className="flex-1 sm:flex-none">
                    <Plus className="mr-2 h-4 w-4" /> Add ledger
                  </Button>
                </div>
              </div>

              <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
                <GoGstDashboard
                  documents={suiteState.documents}
                  invoices={invoices}
                  expenses={expenses}
                  incomes={suiteState.incomes}
                  clients={clients}
                  inventory={inventory}
                  productMeta={suiteState.productMeta}
                  receipts={receipts}
                  loginLogs={suiteState.loginLogs}
                  financialYear={suiteState.suiteSettings.financialYear}
                  onNavigateModule={(t) => setActiveTab(t as AppTab)}
                  onQuickCreateDoc={triggerQuickCreateDoc}
                />
              </Suspense></ErrorBoundary>

              <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                <section className="khata-cover rounded-2xl pl-10 pr-6 py-6 lg:col-span-2 flex flex-col" aria-label="Net position">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-medium khata-muted">Net position</h3>
                    <span className="text-xs khata-muted">{accounts.length} {accounts.length === 1 ? "ledger" : "ledgers"}</span>
                  </div>
                  <CurrencyDisplay amount={totalBalance} className="font-headline text-4xl md:text-[2.75rem] leading-tight mt-2 text-teal-50 break-all" />
                  <div className="khata-rule my-5" />
                  <dl className="space-y-2.5 text-sm mt-auto">
                    <div className="flex items-center justify-between">
                      <dt className="flex items-center gap-2 khata-muted"><ArrowUpRight className="h-4 w-4" /> Came in today</dt>
                      <dd><CurrencyDisplay amount={todayStats.credit} className="text-teal-50" /></dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="flex items-center gap-2 khata-muted"><ArrowDownLeft className="h-4 w-4" /> Went out today</dt>
                      <dd><CurrencyDisplay amount={todayStats.debit} className="text-teal-50" /></dd>
                    </div>
                    <div className="khata-rule opacity-60" />
                    <div className="flex items-center justify-between">
                      <dt className="khata-muted">Net today</dt>
                      <dd><CurrencyDisplay amount={todayStats.credit - todayStats.debit} showSign className="text-teal-200" /></dd>
                    </div>
                  </dl>
                </section>
                <div className="lg:col-span-3">
                  <CashflowStrip transactions={transactions} />
                </div>
              </div>

              <div className="flex items-baseline justify-between pt-2">
                <h3 className="font-headline text-lg font-semibold">Ledgers</h3>
                {accounts.length > 0 && (
                  <Button variant="link" className="h-auto p-0 text-sm" onClick={() => setActiveTab("ledger")}>Open ledger view</Button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {accounts.length === 0 ? (
                  <div className="col-span-full py-12 px-6 text-center border-2 border-dashed rounded-2xl">
                    <p className="font-medium">Your khata is empty</p>
                    <p className="text-sm text-muted-foreground mt-1 mb-5">Add a ledger for your cash box, a bank account or a customer to start posting entries.</p>
                    <Button onClick={() => { setNewAccountContext('company'); setIsNewAccountOpen(true); }}><Plus className="mr-2 h-4 w-4" /> Add your first ledger</Button>
                  </div>
                ) : (
                  accounts.map((acc) => (
                    <AccountCard 
                      key={acc.id} 
                      account={acc} 
                      onClick={() => {
                        setSelectedAccountId(acc.id);
                        setActiveTab("ledger");
                      }}
                      onEdit={setEditingAccount}
                      onDelete={setAccountToDelete}
                      isActive={selectedAccountId === acc.id}
                    />
                  ))
                )}
              </div>

              {accounts.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                  <div className="lg:col-span-2 scroll-mt-24" id="entry-form">
                    <TransactionForm 
                      accounts={accounts}
                      defaultAccountId={selectedAccountId}
                      onSuccess={handleTransactionAdd}
                      onCreateCustomer={() => { setNewAccountContext('buyer'); setIsNewAccountOpen(true); }}
                    />
                  </div>
                  <section className="rounded-2xl bg-card elev-2 p-5" aria-labelledby="recent-title">
                    <h3 id="recent-title" className="font-headline text-lg font-semibold mb-3">Recent entries</h3>
                    {transactions.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-6">Entries you post appear here, newest first.</p>
                    ) : (
                      <ul className="divide-y">
                        {[...transactions].sort((a,b) => b.date - a.date).slice(0, 6).map(t => {
                          const acc = accounts.find(a => a.id === t.accountId);
                          const isIn = t.type === 'Credit';
                          return (
                            <li key={t.id}>
                              <button
                                type="button"
                                onClick={() => { setSelectedAccountId(t.accountId); setActiveTab("ledger"); }}
                                className="w-full flex items-center gap-3 py-2.5 text-left rounded-md hover:bg-surface-2 -mx-2 px-2 transition-colors duration-fast"
                              >
                                <span className={cn("grid place-items-center h-8 w-8 rounded-full shrink-0", isIn ? "bg-credit-subtle text-credit" : "bg-debit-subtle text-debit")}>
                                  {isIn ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                                </span>
                                <span className="flex-1 min-w-0">
                                  <span className="block text-sm font-medium truncate">{t.description || (isIn ? "Received" : "Paid")}</span>
                                  <span className="block text-xs text-muted-foreground truncate">{acc?.name}, {format(new Date(t.date), "d MMM, h:mm a")}</span>
                                </span>
                                <CurrencyDisplay amount={t.amount} className={isIn ? 'amount-credit text-sm' : 'amount-debit text-sm'} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                </div>
              )}
            </div>
          )}

          {activeTab === "ledger" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-2 duration-500">
               {!selectedAccountId ? (
                 <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                   <div className="bg-muted p-6 rounded-full">
                     <History className="h-12 w-12 text-muted-foreground" />
                   </div>
                   <h2 className="text-2xl font-bold">Select an Account</h2>
                   <p className="text-muted-foreground max-w-md">Choose an account to view its full transaction history, audit trails, and generate professional reports.</p>
                   <div className="w-full max-w-xs pt-4">
                    <Select onValueChange={(val) => setSelectedAccountId(val)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose Account..." />
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map(a => (
                          <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                   </div>
                   <Button variant="outline" onClick={() => setActiveTab("dashboard")}>Back to Dashboard</Button>
                 </div>
               ) : (
                 <>
                   <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                     <div>
                       <div className="flex items-center gap-2 mb-1">
                         <Button variant="ghost" size="icon" onClick={() => setActiveTab("dashboard")} className="h-8 w-8">
                           <ChevronLeft className="h-4 w-4" />
                         </Button>
                         <h2 className="font-headline text-3xl font-semibold">{selectedAccount?.name}</h2>
                       </div>
                        <p className="text-muted-foreground ml-10 italic mb-2">Detailed Transaction Ledger</p>
                        {selectedAccount && (selectedAccount.gstin || selectedAccount.phone || selectedAccount.address) && (
                          <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2 ml-10 text-xs text-muted-foreground">
                            {selectedAccount.gstin && (
                              <span className="bg-primary/10 text-primary px-2.5 py-0.5 rounded font-mono font-medium flex items-center">
                                GSTIN: {selectedAccount.gstin}
                              </span>
                            )}
                            {selectedAccount.phone && (
                              <span className="flex items-center gap-1">
                                <span className="font-semibold opacity-70">Phone:</span> {selectedAccount.phone}
                              </span>
                            )}
                            {selectedAccount.address && (
                              <span className="flex items-center gap-1">
                                <span className="font-semibold opacity-70">Address:</span> {selectedAccount.address}
                              </span>
                            )}
                          </div>
                        )}
                     </div>
                     <div className="flex items-center space-x-2">
                      <Button variant="outline" onClick={handleExportExcel}>
                        <Download className="mr-2 h-4 w-4" /> Export Excel
                      </Button>
                      <Button variant="outline" onClick={() => setIsReportOpen(true)}>
                        <Printer className="mr-2 h-4 w-4" /> Full Report
                      </Button>
                      <Select 
                        value={selectedAccountId || ""} 
                        onValueChange={(val) => setSelectedAccountId(val)}
                      >
                        <SelectTrigger className="w-[180px]">
                          <SelectValue placeholder="Switch Account" />
                        </SelectTrigger>
                        <SelectContent>
                          {accounts.map(a => (
                            <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                    {/* Left Column: Filters, Metrics, Table */}
                    <div className="lg:col-span-2 space-y-6">
                      {/* Search and Date filters block */}
                      <div className="bg-card p-4 rounded-xl border border-primary/5 shadow-sm space-y-4 md:space-y-0 md:flex md:items-center md:justify-between gap-4">
                        <div className="flex-1 relative">
                          <Input
                            type="text"
                            placeholder="Search transactions by narration, amount, or type..."
                            value={ledgerSearch}
                            onChange={(e) => setLedgerSearch(e.target.value)}
                            className="h-10 pl-3 pr-10"
                          />
                          {ledgerSearch && (
                            <button 
                              onClick={() => setLedgerSearch("")}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs font-semibold"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-muted-foreground font-medium">From</span>
                            <Input
                              type="date"
                              value={ledgerStartDate}
                              onChange={(e) => setLedgerStartDate(e.target.value)}
                              className="h-10 text-xs w-[140px]"
                            />
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-muted-foreground font-medium">To</span>
                            <Input
                              type="date"
                              value={ledgerEndDate}
                              onChange={(e) => setLedgerEndDate(e.target.value)}
                              className="h-10 text-xs w-[140px]"
                            />
                          </div>
                          {(ledgerStartDate || ledgerEndDate || ledgerSearch) && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => {
                                setLedgerSearch("");
                                setLedgerStartDate("");
                                setLedgerEndDate("");
                              }}
                              className="text-xs h-10 hover:bg-sand-100"
                            >
                              Reset
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <Card className="glass-card premium-glow premium-heading-card bg-muted/10 shadow-sm relative group">
                          <CardContent className="pt-6">
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Opening Balance</p>
                                <div className="text-2xl font-bold mt-1">
                                  <CurrencyDisplay amount={selectedAccount?.initialBalance || 0} />
                                </div>
                              </div>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground hover:text-primary shrink-0 -mt-1 -mr-2"
                                onClick={() => setEditingAccount(selectedAccount || null)}
                                title="Edit Opening Balance"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="glass-card premium-glow premium-heading-card ring-1 ring-primary/20 border-primary shadow-md">
                          <CardContent className="pt-6">
                            <p className="text-xs text-primary uppercase font-bold tracking-wider">Net Balance</p>
                            <div className="text-2xl font-bold mt-1 text-primary">
                              <CurrencyDisplay amount={selectedAccount?.currentBalance || 0} />
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="glass-card premium-glow premium-heading-card bg-muted/10 shadow-sm">
                          <CardContent className="pt-6">
                            <p className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Total Entries</p>
                            <div className="text-2xl font-bold mt-1">
                              {accountTransactions.length}
                            </div>
                          </CardContent>
                        </Card>
                      </div>

                      <div className="bg-card rounded-xl border border-primary/10 shadow-sm overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/50">
                              <TableHead className="font-bold">Date</TableHead>
                              <TableHead className="font-bold">Description / Narration</TableHead>
                              <TableHead className="text-right font-bold">Credit (In)</TableHead>
                              <TableHead className="text-right font-bold">Debit (Out)</TableHead>
                              <TableHead className="text-right font-bold">Running Balance</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {accountTransactions.length === 0 ? (
                              <TableRow>
                                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground italic">
                                  No transactions recorded for this account.
                                </TableCell>
                              </TableRow>
                            ) : (
                              accountTransactions.map((t) => (
                                <TableRow key={t.id} className="group hover:bg-muted/30 transition-colors">
                                  <TableCell className="font-medium whitespace-nowrap">
                                    {format(t.date, "dd MMM yyyy")}
                                  </TableCell>
                                  <TableCell className="max-w-[300px] truncate text-sm" title={t.description}>
                                    {t.description}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {t.type === "Credit" ? (
                                      <span className="text-credit font-semibold">+<CurrencyDisplay amount={t.amount} /></span>
                                    ) : <span className="text-muted-foreground">-</span>}
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {t.type === "Debit" ? (
                                      <span className="text-destructive font-semibold">-<CurrencyDisplay amount={t.amount} /></span>
                                    ) : <span className="text-muted-foreground">-</span>}
                                  </TableCell>
                                  <TableCell className="text-right font-bold text-primary">
                                    <CurrencyDisplay amount={t.balanceAfter} />
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <div className="flex justify-end gap-1">
                                      <Button 
                                        size="icon" 
                                        variant="ghost" 
                                        onClick={() => setSelectedVoucher({ t, a: accounts.find(acc => acc.id === t.accountId)! })}
                                        className="h-8 w-8 text-accent hover:bg-accent/10"
                                      >
                                        <FileText className="h-4 w-4" />
                                      </Button>
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button size="icon" variant="ghost" className="h-8 w-8">
                                            <MoreVertical className="h-4 w-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                          <DropdownMenuItem onClick={() => setEditingTransaction(t)}>
                                            <Pencil className="mr-2 h-4 w-4" /> Edit
                                          </DropdownMenuItem>
                                          {t.gstEnabled && (
                                            <DropdownMenuItem onClick={() => setSelectedInvoice({ t, a: accounts.find(acc => acc.id === t.accountId)! })}>
                                              <FileText className="mr-2 h-4 w-4 text-primary" /> View Invoice
                                            </DropdownMenuItem>
                                          )}
                                          <DropdownMenuItem 
                                            onClick={() => setTransactionToDelete(t.id)} 
                                            className="text-destructive focus:text-destructive"
                                          >
                                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </TableCell>
                                </TableRow>
                              ))
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </div>

                    {/* Right Column: Quick Entry Form */}
                    <div className="space-y-4">
                      <TransactionForm 
                        accounts={accounts}
                        defaultAccountId={selectedAccountId}
                        onSuccess={handleTransactionAdd}
                        onCreateCustomer={() => { setNewAccountContext('buyer'); setIsNewAccountOpen(true); }}
                      />
                    </div>
                  </div>
                 </>
               )}
            </div>
          )}

          {activeTab === "analytics" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-right-2 duration-500 pb-12">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-headline text-3xl font-semibold">Cash Flow Analytics</h2>
                  <p className="text-muted-foreground font-medium text-sm">Visual insights into your income, expenses, and cash flow trends</p>
                </div>
                
                <div className="w-full sm:w-[220px]">
                  <Label htmlFor="analyticsFilter" className="text-xs font-semibold text-sand-700 block mb-1">Filter Portfolio</Label>
                  <Select 
                    value={analyticsAccountId} 
                    onValueChange={(val) => setAnalyticsAccountId(val)}
                  >
                    <SelectTrigger id="analyticsFilter" className="bg-card">
                      <SelectValue placeholder="All Accounts" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Global (All Accounts)</SelectItem>
                      {accounts.map(a => (
                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Key Summary metrics for last 6 months */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80 bg-sand-50/50">
                  <CardHeader className="py-4">
                    <CardDescription className="text-xs uppercase font-bold text-sand-500">6-Month Total Inflow</CardDescription>
                    <CardTitle className="premium-heading text-2xl text-credit font-bold">
                      <CurrencyDisplay amount={analyticsData.reduce((sum, item) => sum + item.income, 0)} />
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80 bg-sand-50/50">
                  <CardHeader className="py-4">
                    <CardDescription className="text-xs uppercase font-bold text-sand-500">6-Month Total Outflow</CardDescription>
                    <CardTitle className="premium-heading text-2xl text-destructive font-bold">
                      <CurrencyDisplay amount={analyticsData.reduce((sum, item) => sum + item.expenses, 0)} />
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80 bg-primary/5 border-primary/10">
                  <CardHeader className="py-4">
                    <CardDescription className="text-xs uppercase font-bold text-primary/80">Average Monthly Cash Flow</CardDescription>
                    <CardTitle className="premium-heading text-2xl font-bold">
                      <CurrencyDisplay 
                        amount={
                          analyticsData.length > 0 
                            ? analyticsData.reduce((sum, item) => sum + item.net, 0) / analyticsData.length 
                            : 0
                        } 
                        showSign 
                      />
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              {/* Charts grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Cash Flow Line Chart */}
                <Card className="glass-card premium-glow premium-heading-card shadow-md border-sand-200/80 p-6 space-y-4 lg:col-span-2">
                  <div>
                    <h3 className="font-headline text-lg font-semibold text-foreground">Net Cash Flow Trend</h3>
                    <p className="text-xs text-muted-foreground">Monthly net savings (Inflow - Outflow) over the last 6 months</p>
                  </div>
                  <div className="h-[220px] sm:h-[300px] w-full pt-4">
                    {analyticsData.some(d => d.income > 0 || d.expenses > 0) ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={analyticsData}>
                          <defs>
                            <linearGradient id="colorNetFlow" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--teal-500))" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="hsl(var(--teal-500))" stopOpacity={0.0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val}`} />
                          <Tooltip 
                            contentStyle={{ background: "hsl(var(--popover))", borderRadius: "8px", border: "1px solid hsl(var(--border))", color: "hsl(var(--popover-foreground))", fontSize: 12 }}
                            labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }}
                            formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Net Cash Flow"]}
                          />
                          <Area type="monotone" dataKey="net" stroke="hsl(var(--teal-500))" strokeWidth={3} fillOpacity={1} fill="url(#colorNetFlow)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full w-full flex items-center justify-center border-2 border-dashed rounded-lg bg-sand-50 text-muted-foreground text-sm italic">
                        No financial activity recorded in the last 6 months.
                      </div>
                    )}
                  </div>
                </Card>

                {/* Income vs Expenses Double Bar Chart */}
                <Card className="glass-card premium-glow premium-heading-card shadow-md border-sand-200/80 p-6 space-y-4">
                  <div>
                    <h3 className="font-headline text-lg font-semibold text-foreground">Monthly Inflow vs Outflow</h3>
                    <p className="text-xs text-muted-foreground">Side-by-side comparison of total Credits and total Debits</p>
                  </div>
                  <div className="h-[220px] sm:h-[280px] w-full pt-4">
                    {analyticsData.some(d => d.income > 0 || d.expenses > 0) ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analyticsData} margin={{ left: -10 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val}`} />
                          <Tooltip 
                            contentStyle={{ background: "hsl(var(--popover))", borderRadius: "8px", border: "1px solid hsl(var(--border))", color: "hsl(var(--popover-foreground))", fontSize: 12 }}
                            labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }}
                            formatter={(value) => `₹${Number(value).toLocaleString("en-IN")}`}
                          />
                          <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                          <Bar dataKey="income" name="Inflow (Credits)" fill="hsl(var(--credit))" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="expenses" name="Outflow (Debits)" fill="hsl(var(--debit))" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full w-full flex items-center justify-center border-2 border-dashed rounded-lg bg-sand-50 text-muted-foreground text-sm italic">
                        No transactions recorded yet.
                      </div>
                    )}
                  </div>
                </Card>

                {/* Expense Graph */}
                <Card className="glass-card premium-glow premium-heading-card shadow-md border-sand-200/80 p-6 space-y-4">
                  <div>
                    <h3 className="font-headline text-lg font-semibold text-foreground">Monthly Expenses Trend</h3>
                    <p className="text-xs text-muted-foreground">Detailed view of total Outflows (Debits)</p>
                  </div>
                  <div className="h-[220px] sm:h-[280px] w-full pt-4">
                    {analyticsData.some(d => d.income > 0 || d.expenses > 0) ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={analyticsData}>
                          <defs>
                            <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--debit))" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="hsl(var(--debit))" stopOpacity={0.0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val}`} />
                          <Tooltip 
                            contentStyle={{ background: "hsl(var(--popover))", borderRadius: "8px", border: "1px solid hsl(var(--border))", color: "hsl(var(--popover-foreground))", fontSize: 12 }}
                            labelStyle={{ color: "hsl(var(--foreground))", fontWeight: 600 }}
                            formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Total Outflow"]}
                          />
                          <Area type="monotone" dataKey="expenses" stroke="hsl(var(--debit))" strokeWidth={3} fillOpacity={1} fill="url(#colorExpense)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full w-full flex items-center justify-center border-2 border-dashed rounded-lg bg-sand-50 text-muted-foreground text-sm italic">
                        No expense logs recorded yet.
                      </div>
                    )}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {activeTab === "gst_sales" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <DocumentWorkspace
                mode="sale"
                documents={suiteState.documents}
                onSaveDocument={(doc) =>
                  updateSuite((prev) => ({
                    ...prev,
                    documents: prev.documents.some((d) => d.id === doc.id)
                      ? prev.documents.map((d) => (d.id === doc.id ? doc : d))
                      : [doc, ...prev.documents],
                  }))
                }
                onDeleteDocument={(docId) =>
                  updateSuite((prev) => ({ ...prev, documents: prev.documents.filter((d) => d.id !== docId) }))
                }
                clients={clients}
                setClients={setClients}
                partyMeta={suiteState.partyMeta}
                inventory={inventory}
                setInventory={setInventory}
                productMeta={suiteState.productMeta}
                businessProfile={businessProfile}
                suiteSettings={suiteState.suiteSettings}
                invoices={invoices}
                setInvoices={setInvoices}
                canAdd={hasStaffPermission(activeStaff, "sale", "add")}
                canEdit={hasStaffPermission(activeStaff, "sale", "edit")}
                canDelete={hasStaffPermission(activeStaff, "sale", "remove")}
                quickCreateRequest={quickCreateRequest}
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Sale Docs")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_purchase" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <DocumentWorkspace
                mode="purchase"
                documents={suiteState.documents}
                onSaveDocument={(doc) =>
                  updateSuite((prev) => ({
                    ...prev,
                    documents: prev.documents.some((d) => d.id === doc.id)
                      ? prev.documents.map((d) => (d.id === doc.id ? doc : d))
                      : [doc, ...prev.documents],
                  }))
                }
                onDeleteDocument={(docId) =>
                  updateSuite((prev) => ({ ...prev, documents: prev.documents.filter((d) => d.id !== docId) }))
                }
                clients={clients}
                setClients={setClients}
                partyMeta={suiteState.partyMeta}
                inventory={inventory}
                setInventory={setInventory}
                productMeta={suiteState.productMeta}
                businessProfile={businessProfile}
                suiteSettings={suiteState.suiteSettings}
                invoices={invoices}
                setInvoices={setInvoices}
                canAdd={hasStaffPermission(activeStaff, "purchase", "add")}
                canEdit={hasStaffPermission(activeStaff, "purchase", "edit")}
                canDelete={hasStaffPermission(activeStaff, "purchase", "remove")}
                quickCreateRequest={quickCreateRequest}
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Purchase Docs")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_other" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <DocumentWorkspace
                mode="other"
                documents={suiteState.documents}
                onSaveDocument={(doc) =>
                  updateSuite((prev) => ({
                    ...prev,
                    documents: prev.documents.some((d) => d.id === doc.id)
                      ? prev.documents.map((d) => (d.id === doc.id ? doc : d))
                      : [doc, ...prev.documents],
                  }))
                }
                onDeleteDocument={(docId) =>
                  updateSuite((prev) => ({ ...prev, documents: prev.documents.filter((d) => d.id !== docId) }))
                }
                clients={clients}
                setClients={setClients}
                partyMeta={suiteState.partyMeta}
                inventory={inventory}
                setInventory={setInventory}
                productMeta={suiteState.productMeta}
                businessProfile={businessProfile}
                suiteSettings={suiteState.suiteSettings}
                invoices={invoices}
                setInvoices={setInvoices}
                canAdd={hasStaffPermission(activeStaff, "sale", "add")}
                canEdit={hasStaffPermission(activeStaff, "sale", "edit")}
                canDelete={hasStaffPermission(activeStaff, "sale", "remove")}
                quickCreateRequest={quickCreateRequest}
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Other Docs")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_parties" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <PartiesWorkspace
                clients={clients}
                setClients={setClients}
                partyMeta={suiteState.partyMeta}
                onSavePartyMeta={(meta) =>
                  updateSuite((prev) => ({
                    ...prev,
                    partyMeta: { ...prev.partyMeta, [meta.clientId]: meta },
                  }))
                }
                documents={suiteState.documents}
                suiteSettings={suiteState.suiteSettings}
                onUpdateSuiteSettings={(next) =>
                  updateSuite((prev) => ({ ...prev, suiteSettings: next }))
                }
                canAdd={hasStaffPermission(activeStaff, "customer", "add")}
                canEdit={hasStaffPermission(activeStaff, "customer", "edit")}
                canDelete={hasStaffPermission(activeStaff, "customer", "remove")}
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Parties")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_inventory" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <InventoryWorkspace
                inventory={inventory}
                setInventory={setInventory}
                productMeta={suiteState.productMeta}
                onSaveProductMeta={(meta) =>
                  updateSuite((prev) => ({
                    ...prev,
                    productMeta: { ...prev.productMeta, [meta.inventoryId]: meta },
                  }))
                }
                boms={suiteState.boms}
                onSaveBom={(bom) =>
                  updateSuite((prev) => ({ ...prev, boms: [bom, ...prev.boms] }))
                }
                onDeleteBom={(id) =>
                  updateSuite((prev) => ({ ...prev, boms: prev.boms.filter((b) => b.id !== id) }))
                }
                suiteSettings={suiteState.suiteSettings}
                canAdd={hasStaffPermission(activeStaff, "product", "add")}
                canEdit={hasStaffPermission(activeStaff, "product", "edit")}
                canDelete={hasStaffPermission(activeStaff, "product", "remove")}
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Inventory")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_payments" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <PaymentsWorkspace
                documents={suiteState.documents}
                onUpdateDocument={(doc) =>
                  updateSuite((prev) => ({
                    ...prev,
                    documents: prev.documents.map((d) => (d.id === doc.id ? doc : d)),
                  }))
                }
                receipts={receipts}
                setReceipts={setReceipts}
                advances={suiteState.advances}
                onSaveAdvance={(adv) =>
                  updateSuite((prev) => ({
                    ...prev,
                    advances: prev.advances.some((a) => a.id === adv.id)
                      ? prev.advances.map((a) => (a.id === adv.id ? adv : a))
                      : [adv, ...prev.advances],
                  }))
                }
                onDeleteAdvance={(id) =>
                  updateSuite((prev) => ({ ...prev, advances: prev.advances.filter((a) => a.id !== id) }))
                }
                clients={clients}
                businessProfile={businessProfile}
                suiteSettings={suiteState.suiteSettings}
                canAdd={hasStaffPermission(activeStaff, "payment", "add")}
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Payments")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_reports" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <ReportsComplianceWorkspace
                documents={suiteState.documents}
                invoices={invoices}
                expenses={expenses}
                inventory={inventory}
                productMeta={suiteState.productMeta}
                businessProfile={businessProfile}
                financialYear={suiteState.suiteSettings.financialYear}
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Reports")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_tools" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <FreeGstTools
                onCreatePartyFromGstin={(p) => {
                  const id = crypto.randomUUID();
                  const newParty: Client = {
                    id,
                    name: p.name || 'New Party',
                    gstin: (p.gstin || '').toUpperCase(),
                    address: p.address || '',
                    phone: '',
                    type: p.type || 'client',
                    createdAt: Date.now(),
                  };
                  setClients([...clients, newParty]);
                  const check = validateGSTIN(newParty.gstin);
                  updateSuite((prev) => ({
                    ...prev,
                    partyMeta: {
                      ...prev.partyMeta,
                      [id]: {
                        clientId: id,
                        stateCode: check.valid ? check.stateCode : undefined,
                        stateName: check.valid ? check.stateName : undefined,
                        pan: check.valid ? check.pan : undefined,
                      },
                    },
                  }));
                  logActivity('Create', newParty.name, `Added via 1-Click GSTIN Lookup (${newParty.gstin})`, 'GST Tools');
                  toast({ title: 'Party Added', description: `${newParty.name} added to Customers & Vendors.` });
                }}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_letters" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <BusinessLettersAndDrive
                goDriveFiles={suiteState.goDriveFiles}
                onAddDriveFile={(f) =>
                  updateSuite((prev) => ({ ...prev, goDriveFiles: [f, ...prev.goDriveFiles] }))
                }
                onDeleteDriveFile={(id) =>
                  updateSuite((prev) => ({ ...prev, goDriveFiles: prev.goDriveFiles.filter((f) => f.id !== id) }))
                }
                incomes={suiteState.incomes}
                onAddIncome={(inc) =>
                  updateSuite((prev) => ({ ...prev, incomes: [inc, ...prev.incomes] }))
                }
                onDeleteIncome={(id) =>
                  updateSuite((prev) => ({ ...prev, incomes: prev.incomes.filter((i) => i.id !== id) }))
                }
                businessProfile={businessProfile}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst_team" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <TeamAndAuditWorkspace
                staffAccounts={suiteState.staffAccounts}
                onSaveStaff={(s) =>
                  updateSuite((prev) => ({
                    ...prev,
                    staffAccounts: prev.staffAccounts.some((x) => x.id === s.id)
                      ? prev.staffAccounts.map((x) => (x.id === s.id ? s : x))
                      : [s, ...prev.staffAccounts],
                  }))
                }
                onDeleteStaff={(id) =>
                  updateSuite((prev) => ({ ...prev, staffAccounts: prev.staffAccounts.filter((x) => x.id !== id) }))
                }
                activityLogs={suiteState.activityLogs}
                loginLogs={suiteState.loginLogs}
                suiteSettings={suiteState.suiteSettings}
                onUpdateSuiteSettings={(next) =>
                  updateSuite((prev) => ({ ...prev, suiteSettings: next }))
                }
                onLogActivity={(a, t, d) => logActivity(a, t, d, "Team & Config")}
              />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "expenses" && (
            <ErrorBoundary><Suspense fallback={<ModuleLoading />}>
              <ExpenseTracker expenses={expenses} onSave={saveExpense} onDelete={deleteExpense}
                businessName={businessProfile.companyName} storageLabel={expenseStorageLabel} />
            </Suspense></ErrorBoundary>
          )}

          {activeTab === "gst" && (
            <div className="animate-in fade-in slide-in-from-right-2 duration-500 pb-12">
              <ErrorBoundary>
                <Suspense fallback={<ModuleLoading />}>
                <GSTModule
                  businessProfile={businessProfile}
                  setBusinessProfile={setBusinessProfile}
                  clients={clients}
                  setClients={setClients}
                  inventory={inventory}
                  setInventory={setInventory}
                  invoices={invoices}
                  setInvoices={setInvoices}
                  expenses={expenses}
                  setExpenses={setExpenses}
                  onSaveExpense={saveExpense}
                  onDeleteExpense={deleteExpense}
                  expenseStorageLabel={expenseStorageLabel}
                  recurringTemplates={recurringTemplates}
                  setRecurringTemplates={setRecurringTemplates}
                  receipts={receipts}
                  setReceipts={setReceipts}
                />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {activeTab === "erp" && (
            <div className="animate-in fade-in duration-300 pb-12">
              <ErrorBoundary>
                <Suspense fallback={<ModuleLoading />}>
                  <ErpHub
                    getToken={getAuthToken}
                    section={erpSection}
                    onSectionChange={setErpSection}
                    transactions={transactions}
                    accounts={accounts}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {activeTab === "settings" && (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-500 pb-12">
               <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
                  <div>
                    <h2 className="font-headline text-2xl sm:text-3xl font-semibold">Settings &amp; Configuration</h2>
                    <p className="text-muted-foreground font-medium text-sm">
                      All 25 GoGSTBill Settings &amp; Application Options plus RupeeLedger Security, License Keys &amp; Cloud Backups
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={settingsPanelMode === "gogst" ? "default" : "outline"}
                      className={settingsPanelMode === "gogst" ? "bg-[#00A878] hover:bg-[#009268] text-white" : ""}
                      onClick={() => setSettingsPanelMode("gogst")}
                    >
                      GST Settings &amp; App Options (25 Tabs)
                    </Button>
                    <Button
                      type="button"
                      variant={settingsPanelMode === "system" ? "default" : "outline"}
                      onClick={() => setSettingsPanelMode("system")}
                    >
                      Account, PIN, License &amp; Cloud Sync
                    </Button>
                  </div>
                </div>

                {settingsPanelMode === "gogst" ? (
                  <ErrorBoundary>
                    <Suspense fallback={<ModuleLoading />}>
                      <GoGstSettingsCenter
                        businessProfile={businessProfile}
                        setBusinessProfile={setBusinessProfile}
                        subscription={subscription}
                        user={user}
                        suiteSettings={suiteState.suiteSettings}
                        onUpdateSuiteSettings={(next) =>
                          updateSuite((prev) => ({ ...prev, suiteSettings: next }))
                        }
                        staffAccounts={suiteState.staffAccounts}
                        onSaveStaff={(s) =>
                          updateSuite((prev) => ({
                            ...prev,
                            staffAccounts: prev.staffAccounts.some((x) => x.id === s.id)
                              ? prev.staffAccounts.map((x) => (x.id === s.id ? s : x))
                              : [s, ...prev.staffAccounts],
                          }))
                        }
                        onDeleteStaff={(id) =>
                          updateSuite((prev) => ({
                            ...prev,
                            staffAccounts: prev.staffAccounts.filter((x) => x.id !== id),
                          }))
                        }
                        activityLogs={suiteState.activityLogs}
                        loginLogs={suiteState.loginLogs}
                        goDriveFiles={suiteState.goDriveFiles}
                        onAddDriveFile={(f) =>
                          updateSuite((prev) => ({ ...prev, goDriveFiles: [f, ...prev.goDriveFiles] }))
                        }
                        onDeleteDriveFile={(id) =>
                          updateSuite((prev) => ({
                            ...prev,
                            goDriveFiles: prev.goDriveFiles.filter((x) => x.id !== id),
                          }))
                        }
                        documents={suiteState.documents}
                        clients={clients}
                        inventory={inventory}
                        invoices={invoices}
                        expenses={expenses}
                        onLogActivity={(a, t, d) => logActivity(a, t, d, "Settings")}
                        onOpenSecurityTab={() => setSettingsPanelMode("system")}
                      />
                    </Suspense>
                  </ErrorBoundary>
                ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* User Profile / Session Card */}
                  {user && (
                    <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80 md:col-span-2">
                      <CardHeader>
                        <CardTitle className="premium-heading premium-heading">User Profile & Session</CardTitle>
                        <CardDescription>Manage your active authenticated cloud identity</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-sand-50 border rounded-lg">
                          <div className="flex items-center space-x-4">
                            <img 
                              src={user.avatarUrl || "/logo-96.png"} 
                              alt="" 
                              className="h-16 w-16 rounded-full border bg-sand-100 p-1" 
                            />
                            <div>
                              <p className="font-bold text-lg text-sand-800">{user.name}</p>
                              {user.email && <p className="text-sm text-sand-500 font-mono">{user.email}</p>}
                              {user.phone && <p className="text-sm text-sand-500 font-mono">+91 {user.phone}</p>}
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className={`h-2 w-2 rounded-full ${user.authMethod === 'guest' ? 'bg-warning' : 'bg-credit'}`} />
                                <span className="text-xs font-semibold text-sand-600 capitalize">
                                  Auth Profile: {user.authMethod} Mode
                                </span>
                              </div>
                            </div>
                          </div>
                          <Button 
                            variant="destructive" 
                            onClick={handleLogout} 
                            className="shrink-0 font-medium w-full sm:w-auto"
                          >
                            Sign Out Session
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Business Profile Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">Business Profile Settings</CardTitle>
                      <CardDescription>Configure custom headers for invoices, reports, and statements</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 gap-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="compName" className="text-xs font-semibold text-sand-700">Company / Business Name</Label>
                          <Input 
                            id="compName" 
                            value={businessProfile.companyName} 
                            placeholder="e.g. RupeeLedger Enterprises" 
                            onChange={(e) => handleProfileChange('companyName', e.target.value)} 
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="compAddress" className="text-xs font-semibold text-sand-700">Business Address</Label>
                          <Input 
                            id="compAddress" 
                            value={businessProfile.address} 
                            placeholder="e.g. 123 Financial Tower, New Delhi, India" 
                            onChange={(e) => handleProfileChange('address', e.target.value)} 
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <Label htmlFor="compGSTIN" className="text-xs font-semibold text-sand-700">GSTIN (Optional)</Label>
                            <Input 
                              id="compGSTIN" 
                              value={businessProfile.gstin} 
                              placeholder="e.g. 07AAAAA1111A1Z1" 
                              onChange={(e) => handleProfileChange('gstin', e.target.value)} 
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="compPhone" className="text-xs font-semibold text-sand-700">Contact Phone</Label>
                            <Input 
                              id="compPhone" 
                              value={businessProfile.phone} 
                              placeholder="e.g. +91 98765 43210" 
                              onChange={(e) => handleProfileChange('phone', e.target.value)} 
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="printFooter" className="text-xs font-semibold text-sand-700">Print Statement Footer Message</Label>
                          <Input 
                            id="printFooter" 
                            value={businessProfile.printFooter} 
                            placeholder="e.g. Terms & Conditions apply. Computer generated voucher." 
                            onChange={(e) => handleProfileChange('printFooter', e.target.value)} 
                          />
                        </div>

                        {/* Bank Details Section */}
                        <div className="pt-4 border-t border-sand-200 mt-2 space-y-4">
                          <h4 className="text-sm font-bold text-sand-800">Bank Account Details (Optional)</h4>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label htmlFor="bankName" className="text-xs font-semibold text-sand-700">Bank Name</Label>
                              <Input 
                                id="bankName" 
                                value={businessProfile.bankName || ''} 
                                placeholder="e.g. HDFC Bank" 
                                onChange={(e) => handleProfileChange('bankName', e.target.value)} 
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="bankAccountNo" className="text-xs font-semibold text-sand-700">Account Number</Label>
                              <Input 
                                id="bankAccountNo" 
                                value={businessProfile.bankAccountNumber || ''} 
                                placeholder="e.g. 50100XXXXXXX" 
                                onChange={(e) => handleProfileChange('bankAccountNumber', e.target.value)} 
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="bankIfsc" className="text-xs font-semibold text-sand-700">IFSC Code</Label>
                              <Input 
                                id="bankIfsc" 
                                value={businessProfile.bankIfsc || ''} 
                                placeholder="e.g. HDFC0001234" 
                                onChange={(e) => handleProfileChange('bankIfsc', e.target.value.toUpperCase())} 
                                className="uppercase"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <Label htmlFor="bankBranch" className="text-xs font-semibold text-sand-700">Branch Name</Label>
                              <Input 
                                id="bankBranch" 
                                value={businessProfile.bankBranch || ''} 
                                placeholder="e.g. MG Road Branch" 
                                onChange={(e) => handleProfileChange('bankBranch', e.target.value)} 
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Team & Multi-User Management Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">Team & Multi-User</CardTitle>
                      <CardDescription>Manage user access and roles for your ledger</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between p-4 bg-sand-50 border rounded-lg">
                        <div>
                          <p className="font-semibold text-sm text-sand-800">Active Users</p>
                          <p className="text-xs text-sand-500 mt-0.5">
                            {getDerivedTier(subscription) === 'FREE' ? '1 / 1 User' : 
                             getDerivedTier(subscription) === 'MONTHLY' ? '1 / 5 Users' : 
                             '1 / Unlimited Users'}
                          </p>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            if (getDerivedTier(subscription) === 'FREE') {
                              handleFeatureAccess("Add Team Member", "MONTHLY", () => {});
                            } else if (getDerivedTier(subscription) === 'MONTHLY' /* imagine we reached 5 */) {
                              toast({ title: "Invite Sent", description: "Team member invitation sent." });
                              // We could add logic for max 5, but for now we just allow action
                            } else {
                              toast({ title: "Invite Sent", description: "Team member invitation sent." });
                            }
                          }}
                        >
                          <UserPlus className="h-4 w-4 mr-2" /> Invite Member
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed italic">
                        Team members can access your business data based on their assigned roles. Upgrade your plan to increase the user limit.
                      </p>
                    </CardContent>
                  </Card>

                  {/* Help & Support Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">Help & Support</CardTitle>
                      <CardDescription>Contact us for assistance or dedicated account management</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between p-4 bg-sand-50 border rounded-lg">
                        <div>
                          <p className="font-semibold text-sm text-sand-800">Your Support Level</p>
                          <p className="text-xs text-sand-500 mt-0.5">
                            {getDerivedTier(subscription) === 'FREE' ? 'Email Support' : 
                             getDerivedTier(subscription) === 'MONTHLY' ? 'Priority Support' : 
                             'Dedicated Account Manager'}
                          </p>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            window.location.href = "mailto:rockyashok7313@gmail.com";
                          }}
                        >
                          Contact Support
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed italic">
                        Upgrade your plan to unlock priority chat support or get a dedicated accounting expert assigned to your business.
                      </p>
                    </CardContent>
                  </Card>

                  {/* Security Lock Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">Security Lock</CardTitle>
                      <CardDescription>Secure your local ledger with a 4-digit PIN code</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="flex items-center justify-between p-4 bg-muted/40 rounded-lg border">
                        <div className="space-y-0.5 max-w-[70%]">
                          <p className="font-semibold text-sm">Require PIN Code Lock</p>
                          <p className="text-xs text-muted-foreground">Prompt for 4-digit PIN when loading the app.</p>
                        </div>
                        <button
                          type="button"
                          onClick={togglePinSecurity}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            securitySettings.pinEnabled ? "bg-primary" : "bg-input"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-background shadow-lg ring-0 transition duration-200 ease-in-out ${
                              securitySettings.pinEnabled ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="space-y-3 p-4 bg-muted/20 rounded-lg border border-dashed border-sand-300">
                        <Label htmlFor="pinCode" className="text-xs font-semibold text-sand-700">Set 4-Digit Numeric PIN</Label>
                        <div className="flex flex-col sm:flex-row gap-3">
                          <Input 
                            id="pinCode" 
                            type="password"
                            pattern="[0-9]*"
                            inputMode="numeric"
                            maxLength={4}
                            value={securitySettings.pinCode} 
                            placeholder={securitySettings.hashedPinCode ? "••••" : "xxxx"} 
                            className="font-mono tracking-widest text-center text-lg w-28 h-10 shrink-0"
                            onChange={(e) => handlePinCodeChange(e.target.value)} 
                          />
                          <p className="text-xs text-muted-foreground flex items-center leading-relaxed">
                            Only numbers are permitted. Note: You must specify a valid 4-digit PIN before the startup lock can be toggled active.
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Subscription & Billing Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80 md:col-span-2">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">Subscription & Billing</CardTitle>
                      <CardDescription>Manage your business subscription and license tier</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-primary/5 rounded-lg border border-primary/10">
                          <p className="text-[10px] uppercase font-bold text-primary/80">License Tier</p>
                          <p className="text-lg font-bold mt-1 text-sand-800">{subscription.plan}</p>
                          <span className="inline-block mt-2 px-2.5 py-0.5 text-[10px] font-semibold bg-credit-subtle text-credit rounded-full">
                            {subscription.status.toUpperCase()}
                          </span>
                        </div>

                        <div className="p-4 bg-sand-50 rounded-lg border">
                          <p className="text-[10px] uppercase font-bold text-sand-500">Rate / Billing Plan</p>
                          <p className="text-lg font-bold mt-1 text-sand-800">{subscription.price}</p>
                          <p className="text-xs text-muted-foreground mt-1">Charged via monthly auto-invoice</p>
                        </div>

                        <div className="p-4 bg-sand-50 rounded-lg border">
                          <p className="text-[10px] uppercase font-bold text-sand-500 font-semibold text-primary">Renewal Period</p>
                          <p className="text-lg font-bold mt-1 text-sand-800">{subscription.renewalDate}</p>
                          <p className="text-xs text-muted-foreground mt-1 font-semibold text-primary">
                            {daysRemaining} Days Left in Cycle
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 bg-sand-50 border rounded-lg">
                        <div className="space-y-1 flex-1">
                          <p className="font-semibold text-sm">Purchase Pro Activation Key</p>
                          <p className="text-xs text-muted-foreground">Buy a monthly (30 Days - ₹199) or annual (365 Days - ₹1,999) activation key via Razorpay.</p>
                          <div className="flex flex-wrap gap-2 mt-2">
                            <Button 
                              onClick={() => handleBuyLicenseKey("monthly")} 
                              variant="outline" 
                              size="sm"
                              className="font-medium text-xs bg-white hover:bg-sand-100"
                            >
                              Buy Monthly Key (₹199)
                            </Button>
                            <Button 
                              onClick={() => handleBuyLicenseKey("annual")} 
                              variant="outline" 
                              size="sm"
                              className="font-medium text-xs bg-white border-accent/60 text-accent hover:bg-accent/5"
                            >
                              Buy Annual Key (₹1,999)
                            </Button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 pt-2 border-t">
                        <Label htmlFor="licenseKeyInput" className="text-xs font-semibold text-sand-700">Activate Annual License Key</Label>
                        <div className="flex gap-2 max-w-md">
                          <Input 
                            id="licenseKeyInput" 
                            value={licenseInput} 
                            placeholder="RL-PRO-xxxx-xxxx-xxxx" 
                            className="font-mono uppercase text-sm"
                            onChange={(e) => setLicenseInput(e.target.value)} 
                          />
                          <Button onClick={handleActivateKey} variant="outline" className="shrink-0">
                            Verify & Activate
                          </Button>
                        </div>
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-sand-50 p-3 rounded-lg border gap-2 text-xs">
                          <span className="text-muted-foreground font-medium">
                            Current active system key: <span className="font-mono font-bold text-sand-800 bg-white border px-1.5 py-0.5 rounded">{subscription.licenseKey || "None"}</span>
                          </span>
                          {subscription.licenseKey && subscription.licenseKey !== "FREE-TRIAL" && (
                            <div className="flex gap-2 w-full sm:w-auto justify-end">
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="h-7 text-[10px] bg-white text-sand-700 border-sand-200"
                                onClick={() => {
                                  navigator.clipboard.writeText(subscription.licenseKey || "");
                                  toast({ title: "Key Copied", description: "License key copied to clipboard." });
                                }}
                              >
                                Copy Key
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                className="h-7 text-[10px] bg-white text-brand-700 border-brand-200 hover:bg-brand-50"
                                onClick={() => {
                                  const element = document.createElement("a");
                                  const fileText = `RupeeLedger Pro License Key Backup\n` +
                                                   `---------------------------------\n` +
                                                   `Key: ${subscription.licenseKey}\n` +
                                                   `Plan: ${subscription.plan}\n` +
                                                   `Price: ${subscription.price}\n` +
                                                   `Renewal/Expiry: ${subscription.renewalDate}\n` +
                                                   `Activated on: ${new Date(subscription.purchasedAt || Date.now()).toLocaleString()}\n\n` +
                                                   `Please save this key securely. To restore, paste this key in System Settings.`;
                                  const file = new Blob([fileText], {type: 'text/plain'});
                                  element.href = URL.createObjectURL(file);
                                  element.download = `rupee_ledger_license_backup_${subscription.licenseKey.substring(0,8)}.txt`;
                                  document.body.appendChild(element);
                                  element.click();
                                  document.body.removeChild(element);
                                  toast({ title: "License key backup file downloaded!" });
                                }}
                              >
                                Download Key Backup
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Reseller & License Selling Panel */}
                  {isOwner && (
                    <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80 md:col-span-2">
                      <CardHeader>
                        <CardTitle className="premium-heading text-primary flex items-center gap-2">
                          <svg className="h-5 w-5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                          </svg>
                          Reseller & License Selling Options
                        </CardTitle>
                        <CardDescription>Generate unique activation license keys to sell/distribute to client profiles</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="flex flex-col sm:flex-row items-end gap-4 p-4 bg-sand-50 border rounded-lg">
                          <div className="space-y-1.5 flex-1">
                            <Label htmlFor="keyDurationSelect" className="text-xs font-semibold text-sand-700">License Key Type / Duration</Label>
                            <Select 
                              value={vendorKeyDuration} 
                              onValueChange={(val) => setVendorKeyDuration(val as "monthly" | "annual")}
                            >
                              <SelectTrigger id="keyDurationSelect" className="bg-white">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="monthly">Monthly License Key (30 Days - ₹199 value)</SelectItem>
                                <SelectItem value="annual">Annual Pro License Key (365 Days - ₹1,999 value)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <Button 
                            onClick={handleGenerateLicenseKey} 
                            disabled={isGeneratingKey}
                            className="shrink-0 font-medium w-full sm:w-auto"
                          >
                            {isGeneratingKey ? "Generating Key..." : "Generate License Key"}
                          </Button>
                        </div>

                        <div className="space-y-3 pt-2">
                          <Label className="text-xs font-semibold text-sand-700">Reseller Key Inventory & Logs</Label>
                          {generatedKeysList.length === 0 ? (
                            <div className="text-center p-6 border border-dashed rounded-lg bg-sand-50/50">
                              <p className="text-xs text-muted-foreground">No license keys generated yet. Click generate above to create your first client activation key.</p>
                            </div>
                          ) : (
                            <div className="border rounded-lg overflow-hidden bg-white max-h-[220px] overflow-y-auto">
                              <table className="min-w-full divide-y divide-sand-100 text-left text-xs">
                                <thead className="bg-sand-50 text-sand-500 font-bold uppercase tracking-wider text-[10px]">
                                  <tr>
                                    <th className="px-4 py-2">License Key</th>
                                    <th className="px-4 py-2">Duration</th>
                                    <th className="px-4 py-2">Created</th>
                                    <th className="px-4 py-2">Status</th>
                                    <th className="px-4 py-2 text-right">Action</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-sand-100 font-medium">
                                  {generatedKeysList.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-sand-50/80">
                                      <td className="px-4 py-2.5 font-mono text-[11px] select-all font-bold text-sand-700">{item.key}</td>
                                      <td className="px-4 py-2.5">{item.duration}</td>
                                      <td className="px-4 py-2.5 text-sand-500">{format(item.createdAt, "dd-MM-yyyy HH:mm")}</td>
                                      <td className="px-4 py-2.5">
                                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                          item.status === 'used' 
                                            ? 'bg-sand-100 text-sand-600' 
                                            : 'bg-credit-subtle text-credit'
                                        }`}>
                                          {item.status.toUpperCase()}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5 text-right">
                                        <Button 
                                          variant="outline" 
                                          size="sm" 
                                          className="h-7 text-[10px]" 
                                          onClick={() => {
                                            navigator.clipboard.writeText(item.key);
                                            toast({ title: "Key Copied", description: `${item.key} copied to clipboard.` });
                                          }}
                                        >
                                          Copy Key
                                        </Button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  )}



                  {/* WhatsApp API Key Settings Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80">
                    <CardHeader>
                      <CardTitle className="premium-heading text-primary flex items-center gap-2">
                        <svg className="h-5 w-5 text-credit" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        WhatsApp API Settings
                      </CardTitle>
                      <CardDescription>Configure your personal WASenderAPI key for automated invoice sharing</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="wasenderApiKeyInput" className="text-xs font-semibold text-sand-700">WASender API Key</Label>
                        <Input 
                          id="wasenderApiKeyInput" 
                          type="password"
                          value={wasenderApiKey} 
                          placeholder="Enter your WASender API Key" 
                          className="font-mono text-sm bg-white"
                          onChange={(e) => {
                            setWasenderApiKey(e.target.value);
                            localStorage.setItem("rupee_ledger_wasender_api_key", e.target.value);
                          }} 
                        />
                        <p className="text-[10px] text-muted-foreground">
                          Get your API key from <a href="https://www.wasenderapi.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">wasenderapi.com</a>. Leave blank to use the system default key.
                        </p>
                      </div>
                    </CardContent>
                  </Card>

{/* Data & Backups Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">Data & Backups</CardTitle>
                      <CardDescription>Keep your financial data safe</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Automatic Cloud Backup Toggle */}
                      <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg border">
                        <div className="space-y-0.5 max-w-[70%]">
                          <p className="font-semibold text-sm">Automatic Cloud Backup</p>
                          <p className="text-xs text-muted-foreground">
                            {user && user.authMethod !== 'guest' 
                              ? "Keeps a dated copy of your ledger off this device, taken once a day." 
                              : "Not available in Guest Mode. Log in to enable secure cloud backups."}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!user || user.authMethod === 'guest'}
                          onClick={() => setCloudBackupEnabled(!cloudBackupEnabled)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
                            user && user.authMethod !== 'guest' && cloudBackupEnabled ? "bg-primary" : "bg-input"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-background shadow-lg ring-0 transition duration-200 ease-in-out ${
                              user && user.authMethod !== 'guest' && cloudBackupEnabled ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {user && user.authMethod !== 'guest' && (
                        <div className="flex items-center justify-between p-4 bg-primary/5 rounded-lg border border-primary/10">
                          <div className="space-y-0.5 max-w-[70%]">
                            <p className="font-semibold text-sm">Create a cloud backup</p>
                            <p className="text-xs text-muted-foreground">Save and verify a recovery copy of all business records in this branch.</p>
                          </div>
                          <Button onClick={handleCloudBackupNow} disabled={backupBusy} size="sm" variant="default" className="shrink-0">
                            {backupBusy ? "Verifying backup…" : "Backup Now"}
                          </Button>
                        </div>
                      )}

                      <BackupRestore
                        scopedUserId={(user ? user.id : "guest_local") + "_" + activeBranchId}
                        getToken={getAuthToken}
                        accounts={accounts}
                        transactions={transactions}
                        onRestore={applyRestoredSnapshot}
                        lastCloudBackupAt={localStorage.getItem(cloudBackupAtKey)}
                        lastCloudBackupError={localStorage.getItem(cloudBackupErrorKey)}
                        refreshKey={backupRevision}
                        localSlotCount={localBackupSlotCount}
                        enabled={!!user && user.authMethod !== "guest" && cloudBackupEnabled}
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-muted/30 rounded-lg border gap-4">
                        <div>
                          <p className="font-semibold text-sm">Restore today's device copy</p>
                          <p className="text-xs text-muted-foreground">Falls back to the snapshot held in this browser, for when you are offline.</p>
                        </div>
                        <Button onClick={handleRestoreAutoBackup} size="sm" variant="outline" className="shrink-0">
                          Restore from device
                        </Button>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-muted/30 rounded-lg border gap-4">
                        <div>
                          <p className="font-semibold text-sm">Local Backup</p>
                          <p className="text-xs text-muted-foreground">Export/Import accounts and transaction history as JSON.</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button onClick={handleExportData} size="sm" variant="outline">
                            <Download className="mr-1.5 h-3.5 w-3.5" /> Export
                          </Button>
                          <label className="cursor-pointer shrink-0">
                            <input 
                              type="file" 
                              accept=".json" 
                              onChange={handleImportData} 
                              className="hidden" 
                            />
                            <span className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-3">
                              Import
                            </span>
                          </label>
                        </div>
                      </div>

                      <div className="flex items-center justify-between p-4 bg-destructive/5 rounded-lg border border-destructive/10">
                        <div>
                          <p className="font-semibold text-sm text-destructive">Factory Reset</p>
                          <p className="text-xs text-muted-foreground">Wipe all local data. This action is irreversible.</p>
                        </div>
                        <Button variant="destructive" size="sm" onClick={() => setIsClearDataAlertOpen(true)}>
                          <Trash className="mr-2 h-4 w-4" /> Reset
                        </Button>
                      </div>

                      {/* Supabase Config Check */}
                      {isOwner && (
                        <div className="pt-4 mt-2 border-t space-y-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-sand-400">Database Engine</h4>
                          <div className="grid grid-cols-2 gap-2 text-xs p-3 bg-muted/40 rounded-lg border">
                            <div>
                              <p className="text-sand-500 font-semibold">Active Engine</p>
                              <p className="font-sans text-sand-800 font-bold truncate">
                                Supabase API
                              </p>
                            </div>
                            <div>
                              <p className="text-sand-500 font-semibold">Sync Status</p>
                              <p className="font-semibold mt-0.5">
                                {user && user.authMethod !== 'guest' ? (
                                  <span className="text-credit bg-credit-subtle px-2 py-0.5 rounded border border-credit/30 font-bold">Cloud Synced</span>
                                ) : (
                                  <span className="text-sand-500 bg-sand-100 px-2 py-0.5 rounded border border-sand-200 font-bold font-mono">Guest Local</span>
                                )}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
 
                  

{/* About Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">About RupeeLedger</CardTitle>
                      <CardDescription>Application details</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                       <div className="space-y-3">
                          <div className="flex justify-between text-sm border-b pb-1">
                            <span className="text-muted-foreground font-medium">Build Version</span>
                            <span className="font-bold">1.2.0 Commercial</span>
                          </div>
                          <div className="flex justify-between text-sm border-b pb-1">
                            <span className="text-muted-foreground font-medium">Storage Engine</span>
                            <span className="font-mono text-xs">browser.localStorage + Supabase</span>
                          </div>
                          <div className="flex justify-between text-sm border-b pb-1">
                            <span className="text-muted-foreground font-medium">Privacy Status</span>
                            <span className="text-credit font-bold">Encapsulated</span>
                          </div>
                          <div className="flex justify-between text-sm border-b pb-1">
                            <span className="text-muted-foreground font-medium">Owner / Support</span>
                            <span className="font-bold text-sand-800 text-right">L.ASHOK KUMAR, COIMBATORE (9791335351)</span>
</div>
                          <Button 
                            onClick={handleGenerateLicenseKey} 
                            disabled={isGeneratingKey}
                            className="shrink-0 font-medium w-full sm:w-auto"
                          >
                            {isGeneratingKey ? "Generating Key..." : "Generate License Key"}
                          </Button>
                        </div>

                        <div className="space-y-3 pt-2">
                          <Label className="text-xs font-semibold text-sand-700">Reseller Key Inventory & Logs</Label>
                          {generatedKeysList.length === 0 ? (
                            <div className="text-center p-6 border border-dashed rounded-lg bg-sand-50/50">
                              <p className="text-xs text-muted-foreground">No license keys generated yet. Click generate above to create your first client activation key.</p>
                            </div>
                          ) : (
                            <div className="border rounded-lg overflow-hidden bg-white max-h-[220px] overflow-y-auto">
                              <table className="min-w-full divide-y divide-sand-100 text-left text-xs">
                                <thead className="bg-sand-50 text-sand-500 font-bold uppercase tracking-wider text-[10px]">
                                  <tr>
                                    <th className="px-4 py-2">License Key</th>
                                    <th className="px-4 py-2">Duration</th>
                                    <th className="px-4 py-2">Created</th>
                                    <th className="px-4 py-2">Status</th>
                                    <th className="px-4 py-2 text-right">Action</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-sand-100 font-medium">
                                  {generatedKeysList.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-sand-50/80">
                                      <td className="px-4 py-2.5 font-mono text-[11px] select-all font-bold text-sand-700">{item.key}</td>
                                      <td className="px-4 py-2.5">{item.duration}</td>
                                      <td className="px-4 py-2.5 text-sand-500">{format(item.createdAt, "dd-MM-yyyy HH:mm")}</td>
                                      <td className="px-4 py-2.5">
                                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                          item.status === 'used' 
                                            ? 'bg-sand-100 text-sand-600' 
                                            : 'bg-credit-subtle text-credit'
                                        }`}>
                                          {item.status.toUpperCase()}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5 text-right">
                                        <Button 
                                          variant="outline" 
                                          size="sm" 
                                          className="h-7 text-[10px]" 
                                          onClick={() => {
                                            navigator.clipboard.writeText(item.key);
                                            toast({ title: "Key Copied", description: `${item.key} copied to clipboard.` });
                                          }}
                                        >
                                          Copy Key
                                        </Button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  

                  {/* Integrations & API Card */}
                  <Card className="glass-card premium-glow premium-heading-card shadow-sm border-sand-200/80 md:col-span-2">
                    <CardHeader>
                      <CardTitle className="premium-heading premium-heading">Enterprise Integrations & API</CardTitle>
                      <CardDescription>Connect RupeeLedger with external services (Yearly Plan Required)</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        
                        <div className="border rounded-lg p-4 flex flex-col justify-between h-full bg-sand-50/50">
                          <div>
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-bold text-sand-800">WhatsApp Integration</h4>
                              <span className="bg-warning-subtle text-warning text-xs px-2 py-0.5 rounded font-bold">Yearly</span>
                            </div>
                            <p className="text-sm text-sand-600 mb-4">Automatically send GST invoices, receipts, and payment reminders directly to your clients via WhatsApp Business API.</p>
                          </div>
                          <Button variant="outline" className="w-full" onClick={() => handleFeatureAccess("WhatsApp Integration", "YEARLY", () => toast({ title: "Feature Coming Soon", description: "WhatsApp Integration will be available in the next update." }))}>Configure WhatsApp</Button>
                        </div>

                        <div className="border rounded-lg p-4 flex flex-col justify-between h-full bg-sand-50/50">
                          <div>
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-bold text-sand-800">API Access</h4>
                              <span className="bg-warning-subtle text-warning text-xs px-2 py-0.5 rounded font-bold">Yearly</span>
                            </div>
                            <p className="text-sm text-sand-600 mb-4">Generate API keys to connect RupeeLedger data with your own internal tools, dashboards, or external e-commerce platforms.</p>
                          </div>
                          <Button variant="outline" className="w-full" onClick={() => handleFeatureAccess("API Access", "YEARLY", () => toast({ title: "Feature Coming Soon", description: "API Access will be available in the next update." }))}>Generate API Keys</Button>
                        </div>

                        <div className="border rounded-lg p-4 flex flex-col justify-between h-full bg-sand-50/50">
                          <div>
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-bold text-sand-800">Custom Branding</h4>
                              <span className="bg-warning-subtle text-warning text-xs px-2 py-0.5 rounded font-bold">Yearly</span>
                            </div>
                            <p className="text-sm text-sand-600 mb-4">Remove RupeeLedger watermarks and apply your own custom color themes and domain to all client-facing portals.</p>
                          </div>
                          <Button variant="outline" className="w-full" onClick={() => handleFeatureAccess("Custom Branding", "YEARLY", () => toast({ title: "Feature Coming Soon", description: "Custom Branding will be available in the next update." }))}>Edit Branding</Button>
                        </div>

                        <div className="border rounded-lg p-4 flex flex-col justify-between h-full bg-sand-50/50">
                          <div>
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-bold text-sand-800">Dedicated Account Manager</h4>
                              <span className="bg-warning-subtle text-warning text-xs px-2 py-0.5 rounded font-bold">Yearly</span>
                            </div>
                            <p className="text-sm text-sand-600 mb-4">Get priority WhatsApp and phone support with a dedicated accounting expert assigned to your business.</p>
                          </div>
                          <Button variant="outline" className="w-full" onClick={() => handleFeatureAccess("Dedicated Account Manager", "YEARLY", () => toast({ title: "Feature Coming Soon", description: "Dedicated Account Manager will be available in the next update." }))}>Contact Manager</Button>
                        </div>

                      </div>
                    </CardContent>
                  </Card>
                </div>
                )}
            </div>
          )}
          </div>
        </main>
      </div>

      {/* Account Modals */}
      <Dialog open={isNewAccountOpen || !!editingAccount} onOpenChange={(open) => {
        if (!open) {
          setIsNewAccountOpen(false);
          setEditingAccount(null);
        }
      }}>
        <DialogContent>
          <form onSubmit={handleAccountSubmit} key={editingAccount ? editingAccount.id : "new"}>
            <DialogHeader>
              <DialogTitle>{editingAccount ? "Modify Account" : (newAccountContext === 'buyer' ? "Buyer Name" : "Company Name")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">{newAccountContext === 'buyer' ? "Buyer Name" : "Company Name"}</Label>
                <Input id="name" name="name" defaultValue={editingAccount?.name} placeholder={newAccountContext === 'buyer' ? "e.g. Senthil Kumar" : "e.g. Acme Corp"} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Account Classification</Label>
                <Select name="type" defaultValue={editingAccount?.type || "Cash"}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Liquid Cash</SelectItem>
                    <SelectItem value="Bank">Banking Institution</SelectItem>
                    <SelectItem value="Savings">Savings Reserve</SelectItem>
                    <SelectItem value="Business">Enterprise / Trade</SelectItem>
                    <SelectItem value="Other">Miscellaneous</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="balance">Initial Balance (INR)</Label>
                  <Input 
                    id="balance" 
                    name="balance" 
                    type="number" 
                    step="0.01" 
                    defaultValue={editingAccount ? Math.abs(editingAccount.initialBalance) : ""} 
                    placeholder="0.00" 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="balanceType">Balance Type</Label>
                  <Select name="balanceType" defaultValue={editingAccount && editingAccount.initialBalance < 0 ? "Debit" : "Credit"}>
                    <SelectTrigger id="balanceType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Credit">Credit (Asset / Cash In)</SelectItem>
                      <SelectItem value="Debit">Debit (Liability / Loan / Cash Out)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="gstin">GSTIN (Optional)</Label>
                <Input 
                  id="gstin" 
                  name="gstin" 
                  defaultValue={editingAccount?.gstin} 
                  placeholder="e.g. 07AAAAA1111A1Z1" 
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address (Optional)</Label>
                <Input 
                  id="address" 
                  name="address" 
                  defaultValue={editingAccount?.address} 
                  placeholder="Street name, City, State" 
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number (Optional)</Label>
                <Input 
                  id="phone" 
                  name="phone" 
                  defaultValue={editingAccount?.phone} 
                  placeholder="e.g. +91 99999 99999" 
                />
              </div>
              <div className="space-y-2 pt-2 border-t border-sand-100">
                <Label className="text-muted-foreground font-semibold">Bank Details</Label>
                <div className="grid grid-cols-2 gap-3 mt-1">
                  <Input id="bankName" name="bankName" defaultValue={editingAccount?.bankName} placeholder="Bank Name" />
                  <Input id="bankAccountName" name="bankAccountName" defaultValue={editingAccount?.bankAccountName} placeholder="Account Holder Name" />
                  <Input id="bankAccountNumber" name="bankAccountNumber" defaultValue={editingAccount?.bankAccountNumber} placeholder="Account Number" />
                  <Input id="bankIfsc" name="bankIfsc" defaultValue={editingAccount?.bankIfsc} placeholder="IFSC Code" />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full shadow-sm">
                {editingAccount ? "Apply Changes" : "Initialize Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transaction Edit Modal */}
      <Dialog open={!!editingTransaction} onOpenChange={(open) => !open && setEditingTransaction(null)}>
        <DialogContent>
          <form onSubmit={handleTransactionEditSubmit} key={editingTransaction ? editingTransaction.id : "new"}>
            <DialogHeader>
              <DialogTitle>Update Entry Record</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Ledger Account</Label>
                <Select name="accountId" defaultValue={editingTransaction?.accountId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a ledger" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {[...accounts].sort((a, b) => a.name.localeCompare(b.name)).map(acc => (
                      <SelectItem key={acc.id} value={acc.id}>
                        {acc.name} ({acc.type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Entry Classification</Label>
                <Select name="type" defaultValue={editingTransaction?.type}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Credit">Credit (Incoming Funds)</SelectItem>
                    <SelectItem value="Debit">Debit (Expenditure)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">Transaction Amount (INR)</Label>
                <Input id="amount" name="amount" type="number" step="0.01" defaultValue={editingTransaction?.amount} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Particulars / Narration</Label>
                <Input id="description" name="description" defaultValue={editingTransaction?.description} required />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full">Confirm Updates</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reports & Vouchers */}
      <Dialog open={!!selectedVoucher} onOpenChange={(open) => !open && setSelectedVoucher(null)}>
        <DialogContent className="glass-card max-w-3xl">
          <DialogHeader className="no-print">
            <DialogTitle>Voucher Document</DialogTitle>
          </DialogHeader>
          <div className="max-h-[70vh] overflow-y-auto pt-2">
            {selectedVoucher && (
              <ErrorBoundary>
                <VoucherPrint transaction={selectedVoucher.t} account={selectedVoucher.a} businessProfile={businessProfile} />
              </ErrorBoundary>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedInvoice} onOpenChange={(open) => !open && setSelectedInvoice(null)}>
        <DialogContent className="glass-card max-w-3xl">
          <DialogHeader className="no-print">
            <DialogTitle>Tax Invoice Document</DialogTitle>
          </DialogHeader>
          <div className="max-h-[75vh] overflow-y-auto pt-2">
            
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isNewInvoiceOpen} onOpenChange={setIsNewInvoiceOpen}>
        <DialogContent className="glass-card max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader className="no-print">
            <DialogTitle>Create GST Tax Invoice</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            {isNewInvoiceOpen && (
              <TransactionForm 
                accounts={accounts}
                defaultAccountId={selectedAccountId}
                defaultGstEnabled={true}
                onSuccess={(data) => { 
                  handleTransactionAdd(data); 
                  setIsNewInvoiceOpen(false); 
                }}
                onCreateCustomer={() => { setNewAccountContext('buyer'); setIsNewAccountOpen(true); }}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isReportOpen} onOpenChange={(open) => setIsReportOpen(open)}>
        <DialogContent className="glass-card max-w-4xl">
          <DialogHeader className="no-print">
            <DialogTitle>Account Audit Statement</DialogTitle>
          </DialogHeader>
          <div className="max-h-[75vh] overflow-y-auto">
            {selectedAccount && <ReportPrint account={selectedAccount} transactions={accountTransactions} businessProfile={businessProfile} />}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isDailyReportOpen} onOpenChange={setIsDailyReportOpen}>
        <DialogContent className="glass-card max-w-4xl">
          <DialogHeader className="no-print">
            <DialogTitle>Chronological Daily Ledger</DialogTitle>
          </DialogHeader>
          <DailyReport 
            transactions={transactions} 
            accounts={accounts} 
            dateInput={dailyReportDateInput}
            setDateInput={setDailyReportDateInput}
            date={dailyReportDate}
            reportMode={dailyReportMode}
            setReportMode={setDailyReportMode}
            selectedMonth={dailyReportMonth}
            setSelectedMonth={setDailyReportMonth}
            selectedYear={dailyReportYear}
            setSelectedYear={setDailyReportYear}
            businessProfile={businessProfile}
            onClose={() => setIsDailyReportOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Alerts */}
      <AlertDialog open={!!accountToDelete} onOpenChange={(open) => !open && setAccountToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Permanent Account Removal?</AlertDialogTitle>
            <AlertDialogDescription>
              This will purge the account and its entire transaction lineage. This action is terminal and cannot be recovered.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abort</AlertDialogCancel>
            <AlertDialogAction onClick={deleteAccount} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Execute Deletion
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!transactionToDelete} onOpenChange={(open) => !open && setTransactionToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Purge Entry?</AlertDialogTitle>
            <AlertDialogDescription>
              Removing this entry will trigger an immediate recalibration of the running balance for all subsequent records in this ledger.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abort</AlertDialogCancel>
            <AlertDialogAction onClick={deleteTransaction} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Execute Purge
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isClearDataAlertOpen} onOpenChange={setIsClearDataAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
               <AlertTriangle className="h-5 w-5 text-destructive" />
               Complete Data Eradication?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This protocol will permanently eliminate every account, entry, and preference from this device&apos;s memory. 
              <strong> You have been warned.</strong> It is recommended to export a backup before proceeding.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abort</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearAllData} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Confirm Eradication
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bought Key Dialog */}
      <Dialog open={!!boughtKey} onOpenChange={(open) => !open && setBoughtKey(null)}>
        <DialogContent className="glass-card max-w-md">
          <DialogHeader>
            <DialogTitle className="text-credit flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              Payment Successful!
            </DialogTitle>
            <DialogDescription>
              Your new {boughtKey?.duration} Pro Activation Key has been created and registered.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-sand-50 border rounded-lg flex items-center justify-between font-mono text-base font-bold text-center select-all tracking-wider text-sand-800">
              {boughtKey?.key}
              <Button 
                onClick={() => {
                  if (boughtKey?.key) {
                    navigator.clipboard.writeText(boughtKey.key);
                    toast({ title: "Key Copied!", description: "License key copied to clipboard." });
                  }
                }}
                size="sm"
                variant="ghost"
                className="ml-2 hover:bg-sand-200/50"
              >
                Copy
              </Button>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong>Instructions:</strong> Copy the code above, paste it in the <strong>&quot;Activate Annual License Key&quot;</strong> field in settings, and click <strong>&quot;Verify &amp; Activate&quot;</strong> to apply it to your account.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setBoughtKey(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UpgradeModal 
           isOpen={upgradeModalOpen} 
           onClose={() => setUpgradeModalOpen(false)} 
           featureName={upgradeFeatureName}
           requiredTier={upgradeRequiredTier}
         />
    </div>
  );
}
