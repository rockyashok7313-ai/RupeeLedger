import React, { useState } from 'react';
import {
  LayoutDashboard, Users, Package, FileText, ShoppingCart, CreditCard,
  Receipt, FolderKanban, BarChart3, Plus, ChevronDown, Keyboard, Bell,
  Search, Sun, Moon, LogOut, Settings, ShieldCheck, History, CalendarDays,
  BookOpen, HardDrive, MessageCircle, X, Layers, Calculator, Wrench
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AVAILABLE_FINANCIAL_YEARS } from '@/lib/gst-tools';
import type { ActivityLogEntry, DocKind, StaffAccount } from '@/lib/gst-suite-types';
import type { BusinessProfile, UserProfile } from '@/lib/types';

export interface GoGstNavProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
  onQuickCreateDoc: (kind: DocKind) => void;
  onOpenCommand: () => void;
  onOpenDailyReport: () => void;
  businessProfile: BusinessProfile;
  user: UserProfile | null;
  activeStaff: StaffAccount | null;
  financialYear: string;
  onChangeFY: (fy: string) => void;
  branchSelect: React.ReactNode;
  themeResolved: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => void;
  lowStockCount: number;
  overdueCount: number;
  recentLogs: ActivityLogEntry[];
  driveCount: number;
  planName: string;
}

const QUICK_CREATE_DOCS: { kind: DocKind; label: string; shortcut: string }[] = [
  { kind: 'tax_invoice', label: 'Sale Invoice', shortcut: 'Alt+S' },
  { kind: 'purchase_invoice', label: 'Purchase Invoice', shortcut: 'Alt+P' },
  { kind: 'quotation', label: 'Quotation', shortcut: 'Alt+Q' },
  { kind: 'delivery_challan', label: 'Delivery Challan', shortcut: 'Alt+D' },
  { kind: 'proforma', label: 'Proforma Invoice', shortcut: 'Alt+F' },
  { kind: 'purchase_order', label: 'Purchase Order', shortcut: 'Alt+U' },
  { kind: 'sales_order', label: 'Sale Order', shortcut: 'Alt+O' },
  { kind: 'job_work_out', label: 'Job Work', shortcut: 'Alt+J' },
  { kind: 'credit_note', label: 'Credit Note', shortcut: 'Alt+R' },
  { kind: 'debit_note', label: 'Debit Note', shortcut: 'Alt+B' },
  { kind: 'service_request', label: 'Service Request', shortcut: 'Alt+T' },
];

const SHORTCUT_LIST: { group: string; keys: [string, string][] }[] = [
  {
    group: 'Navigation',
    keys: [
      ['Alt + H', 'Dashboard'],
      ['Alt + C', 'Customers / Vendors'],
      ['Alt + I', 'Products / Services'],
      ['Alt + E', 'Daily Expenses'],
      ['Alt + A', 'Inward / Outward Payments'],
      ['Alt + L', 'Ledgers (Khata)'],
      ['Ctrl + K', 'Quick Command Search'],
    ],
  },
  {
    group: 'Quick Create Documents',
    keys: [
      ['Alt + S', 'New Sale Invoice'],
      ['Alt + P', 'New Purchase Invoice'],
      ['Alt + Q', 'New Quotation'],
      ['Alt + D', 'New Delivery Challan'],
      ['Alt + F', 'New Proforma Invoice'],
      ['Alt + R', 'New Credit Note'],
      ['Alt + B', 'New Debit Note'],
    ],
  },
];

export function GoGstHeaderNav({
  activeTab,
  onNavigate,
  onQuickCreateDoc,
  onOpenCommand,
  onOpenDailyReport,
  businessProfile,
  user,
  activeStaff,
  financialYear,
  onChangeFY,
  branchSelect,
  themeResolved,
  onToggleTheme,
  onLogout,
  lowStockCount,
  overdueCount,
  recentLogs,
  driveCount,
  planName,
}: GoGstNavProps) {
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);

  const initials = (businessProfile.companyName || user?.name || 'RL')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const alertCount = lowStockCount + overdueCount;

  const isNavActive = (id: string) => {
    if (id === 'dashboard') return activeTab === 'dashboard';
    if (id === 'parties') return activeTab === 'gst_parties';
    if (id === 'products') return activeTab === 'gst_inventory' || activeTab === 'erp';
    if (id === 'sale') return activeTab === 'gst_sales' || activeTab === 'gst';
    if (id === 'purchase') return activeTab === 'gst_purchase';
    if (id === 'payment') return activeTab === 'gst_payments';
    if (id === 'expense') return activeTab === 'expenses';
    if (id === 'other') return activeTab === 'gst_other' || activeTab === 'gst_letters' || activeTab === 'ledger' || activeTab === 'gst_tools';
    if (id === 'report') return activeTab === 'gst_reports' || activeTab === 'analytics';
    return false;
  };

  const tabClass = (active: boolean) =>
    `flex items-center gap-1.5 px-2.5 lg:px-3 py-2.5 text-xs lg:text-[13px] whitespace-nowrap border-r border-border/60 border-b-[3px] transition-colors cursor-pointer ${
      active
        ? 'border-b-[#FF5722] text-foreground font-semibold bg-emerald-50/50 dark:bg-emerald-950/30'
        : 'border-b-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40 font-medium'
    }`;

  return (
    <div className="sticky top-0 z-30 no-print shadow-sm">
      {/* 1. GoGSTBill Signature Emerald Top Header Bar */}
      <header className="bg-[#00A878] text-white px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2 font-extrabold tracking-tight text-sm sm:text-base truncate hover:opacity-90"
          >
            <span className="h-8 w-8 rounded-lg bg-white/15 border border-white/25 grid place-items-center font-black shrink-0">
              ₹
            </span>
            <span className="truncate uppercase">{businessProfile.companyName || 'RupeeLedger GST'}</span>
          </button>

          {/* + Create Quick-Create Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                className="h-8 bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-semibold gap-1 px-2.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Create</span>
                <ChevronDown className="h-3 w-3 opacity-80" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Quick Create Document</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {QUICK_CREATE_DOCS.map((d) => (
                <DropdownMenuItem
                  key={d.kind}
                  onClick={() => onQuickCreateDoc(d.kind)}
                  className="flex items-center justify-between cursor-pointer text-xs"
                >
                  <span>{d.label}</span>
                  <kbd className="text-[10px] text-muted-foreground font-mono">{d.shortcut}</kbd>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Financial Year Selector */}
          <select
            aria-label="Financial Year"
            value={financialYear}
            onChange={(e) => onChangeFY(e.target.value)}
            className="h-8 rounded-md bg-white/15 hover:bg-white/20 text-white border border-white/25 px-2 text-xs font-semibold focus:outline-none [&>option]:text-slate-900"
          >
            {AVAILABLE_FINANCIAL_YEARS.map((fy) => (
              <option key={fy} value={fy}>
                {fy === 'All Years' ? 'All Years' : `F.Y. ${fy}`}
              </option>
            ))}
          </select>

          <div className="hidden lg:block text-slate-900">{branchSelect}</div>
        </div>

        {/* Right Header Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {activeStaff && (
            <Badge className="hidden md:inline-flex bg-amber-400 text-slate-950 hover:bg-amber-400 text-[11px] font-bold">
              {activeStaff.userId} ({activeStaff.role})
            </Badge>
          )}

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenCommand}
            className="h-8 text-white hover:bg-white/15 gap-1.5 px-2.5 text-xs"
            title="Search (Ctrl+K)"
          >
            <Search className="h-4 w-4" />
            <span className="hidden md:inline">Search</span>
            <kbd className="hidden xl:inline text-[10px] bg-white/15 px-1.5 py-0.5 rounded">Ctrl+K</kbd>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setShortcutsOpen(true)}
            className="h-8 w-8 text-white hover:bg-white/15"
            title="Keyboard Shortcuts"
          >
            <Keyboard className="h-4 w-4" />
          </Button>

          {/* Notifications Bell */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-white hover:bg-white/15 relative"
                title="Notifications"
              >
                <Bell className="h-4 w-4" />
                {alertCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold grid place-items-center">
                    {alertCount}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Business Alerts</span>
                <Badge variant="outline">{alertCount} Active</Badge>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {lowStockCount > 0 && (
                <DropdownMenuItem onClick={() => onNavigate('gst_inventory')} className="cursor-pointer text-xs">
                  <span className="text-amber-600 font-semibold mr-1">Low Stock:</span> {lowStockCount} product(s) below alert threshold.
                </DropdownMenuItem>
              )}
              {overdueCount > 0 && (
                <DropdownMenuItem onClick={() => onNavigate('gst_payments')} className="cursor-pointer text-xs">
                  <span className="text-rose-600 font-semibold mr-1">Receivables:</span> {overdueCount} unpaid/overdue invoice(s).
                </DropdownMenuItem>
              )}
              {recentLogs.slice(0, 3).map((l) => (
                <DropdownMenuItem key={l.id} onClick={() => onNavigate('gst_team')} className="cursor-pointer text-xs flex flex-col items-start">
                  <span className="font-medium">{l.action}: {l.target}</span>
                  <span className="text-[11px] text-muted-foreground">{l.details}</span>
                </DropdownMenuItem>
              ))}
              {alertCount === 0 && recentLogs.length === 0 && (
                <div className="p-3 text-xs text-muted-foreground text-center">No new notifications.</div>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleTheme}
            className="h-8 w-8 text-white hover:bg-white/15"
            aria-label="Toggle theme"
          >
            {themeResolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {/* Profile Avatar Button opening Slide-over Drawer */}
          <button
            type="button"
            onClick={() => setProfileDrawerOpen(true)}
            className="h-8 w-8 rounded-full bg-white text-[#00A878] font-extrabold text-xs grid place-items-center shadow-sm hover:scale-105 transition"
            title="Account & Settings Drawer"
          >
            {initials}
          </button>
        </div>
      </header>

      {/* 2. GoGSTBill Crisp White 9-Tab Horizontal Icon Navigation Bar */}
      <nav aria-label="Main modules" className="hidden md:flex items-center bg-card border-b overflow-x-auto">
        <button type="button" onClick={() => onNavigate('dashboard')} className={tabClass(isNavActive('dashboard'))}>
          <LayoutDashboard className="h-4 w-4 text-[#00A878]" />
          <span>Dashboard</span>
        </button>

        {/* Customer / Vendor */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={tabClass(isNavActive('parties'))}>
              <Users className="h-4 w-4 text-blue-600" />
              <span>Customer / Vendor</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => onNavigate('gst_parties')} className="cursor-pointer">Customer / Vendor Master</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_parties')} className="cursor-pointer">Customer / Vendor Groups</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_tools')} className="cursor-pointer">1-Click GSTIN Lookup</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Products / Services */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={tabClass(isNavActive('products'))}>
              <Package className="h-4 w-4 text-indigo-600" />
              <span>Products / Services</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => onNavigate('gst_inventory')} className="cursor-pointer">Products / Services Master</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_inventory')} className="cursor-pointer">Manage Stock &amp; Adjustments</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_inventory')} className="cursor-pointer">Price Lists &amp; Barcodes</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_inventory')} className="cursor-pointer">Bill of Materials (Manufacture)</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('erp')} className="cursor-pointer">Cloud ERP &amp; Godowns</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button type="button" onClick={() => onNavigate('gst_sales')} className={tabClass(isNavActive('sale'))}>
          <FileText className="h-4 w-4 text-emerald-600" />
          <span>Sale Invoice</span>
        </button>

        <button type="button" onClick={() => onNavigate('gst_purchase')} className={tabClass(isNavActive('purchase'))}>
          <ShoppingCart className="h-4 w-4 text-amber-600" />
          <span>Purchase Invoice</span>
        </button>

        {/* Payment */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={tabClass(isNavActive('payment'))}>
              <CreditCard className="h-4 w-4 text-teal-600" />
              <span>Payment</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => onNavigate('gst_payments')} className="cursor-pointer">Inward Payment (Sales Inv.)</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_payments')} className="cursor-pointer">Outward Payment (Purchase Inv.)</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_payments')} className="cursor-pointer">Advance Payments &amp; Reminders</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_payments')} className="cursor-pointer">CTS-2010 Cheque Printing</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Expense Income */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={tabClass(isNavActive('expense'))}>
              <Receipt className="h-4 w-4 text-rose-600" />
              <span>Expense Income</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onClick={() => onNavigate('expenses')} className="cursor-pointer">Daily Expenses</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_letters')} className="cursor-pointer">Other Income</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Other Documents */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={tabClass(isNavActive('other'))}>
              <FolderKanban className="h-4 w-4 text-purple-600" />
              <span>Other Documents</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-60">
            <DropdownMenuItem onClick={() => onQuickCreateDoc('quotation')} className="cursor-pointer">Quotation</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onQuickCreateDoc('proforma')} className="cursor-pointer">Proforma Invoice</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_other')} className="cursor-pointer">Delivery Challan &amp; Job Work</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onQuickCreateDoc('sales_order')} className="cursor-pointer">Sale Order</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onQuickCreateDoc('purchase_order')} className="cursor-pointer">Purchase Order</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onQuickCreateDoc('service_request')} className="cursor-pointer">Service Request</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onQuickCreateDoc('credit_note')} className="cursor-pointer">Credit Note / Debit Note</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onQuickCreateDoc('export_invoice')} className="cursor-pointer">Export / Multi-Currency / SEZ</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onQuickCreateDoc('packing_list')} className="cursor-pointer">Packing List</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onNavigate('gst_letters')} className="cursor-pointer">Business Letters &amp; Go Drive</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('ledger')} className="cursor-pointer">Bank Ledger &amp; Cash Khata</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_tools')} className="cursor-pointer">Free GST Tools (Calc / HSN / GSTIN)</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Report (All 24 Reports) */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={tabClass(isNavActive('report'))}>
              <BarChart3 className="h-4 w-4 text-sky-600" />
              <span>Report</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64 max-h-[75vh] overflow-y-auto">
            <DropdownMenuLabel className="text-[11px] uppercase text-muted-foreground">Sales &amp; Purchase Reports</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onNavigate('gst_reports')} className="cursor-pointer text-xs">Sales &amp; Sales Outstanding</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_reports')} className="cursor-pointer text-xs">Sales &amp; Purchase Product Reports</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_reports')} className="cursor-pointer text-xs">Purchase &amp; Purchase Outstanding</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] uppercase text-muted-foreground">Profit, Stock &amp; Ledger</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onNavigate('gst_reports')} className="cursor-pointer text-xs">Profit &amp; Loss (Bill / Product / Party / Day)</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_reports')} className="cursor-pointer text-xs">Company Ledger &amp; Daybook</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('analytics')} className="cursor-pointer text-xs">Cash Flow Analytics</DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenDailyReport} className="cursor-pointer text-xs">Daily Ledger Print Report</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] uppercase text-muted-foreground">GST Compliance &amp; Tally</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onNavigate('gst_reports')} className="cursor-pointer text-xs">GSTR-1, GSTR-2B Reconciliation &amp; GSTR-3B</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('gst_reports')} className="cursor-pointer text-xs">HSN Summary &amp; TallyPrime XML Export</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>

      {/* Keyboard Shortcuts Modal */}
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Keyboard className="h-5 w-5 text-[#00A878]" /> Keyboard Shortcuts
            </DialogTitle>
            <DialogDescription>Navigate and create GST documents rapidly from anywhere in the app.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-2">
            {SHORTCUT_LIST.map((grp) => (
              <div key={grp.group} className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{grp.group}</h4>
                <div className="border rounded-xl divide-y text-xs">
                  {grp.keys.map(([k, label]) => (
                    <div key={k} className="flex items-center justify-between px-3 py-2">
                      <span>{label}</span>
                      <kbd className="px-2 py-0.5 rounded bg-muted font-mono font-semibold text-[11px]">{k}</kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Slide-over User Profile & Settings Drawer */}
      {profileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]" onClick={() => setProfileDrawerOpen(false)}>
          <div
            className="w-full max-w-xs bg-card h-full shadow-2xl border-l flex flex-col p-5 overflow-y-auto animate-in slide-in-from-right duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-full bg-[#00A878] text-white font-extrabold grid place-items-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{businessProfile.companyName || user?.name || 'Business Owner'}</p>
                  <p className="text-xs text-muted-foreground truncate">{activeStaff ? `Staff: ${activeStaff.role}` : 'Admin / Owner'}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setProfileDrawerOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="py-4 space-y-2 border-b text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Active Plan</span>
                <Badge variant="default" className="bg-[#00A878]">{planName}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Go Drive Files</span>
                <span className="font-mono font-semibold">{driveCount} stored</span>
              </div>
            </div>

            <div className="py-3 space-y-1 flex-1 text-sm">
              <button type="button" onClick={() => { setProfileDrawerOpen(false); onNavigate('settings'); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-left">
                <Settings className="h-4 w-4 text-muted-foreground" /> Company &amp; System Settings
              </button>
              <button type="button" onClick={() => { setProfileDrawerOpen(false); onNavigate('gst_team'); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-left">
                <ShieldCheck className="h-4 w-4 text-muted-foreground" /> Staff Accounts &amp; Audit Logs
              </button>
              <button type="button" onClick={() => { setProfileDrawerOpen(false); onNavigate('ledger'); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-left">
                <History className="h-4 w-4 text-muted-foreground" /> Khata &amp; Bank Ledgers
              </button>
              <button type="button" onClick={() => { setProfileDrawerOpen(false); onOpenDailyReport(); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-left">
                <CalendarDays className="h-4 w-4 text-muted-foreground" /> Daily Ledger Report
              </button>
              <button type="button" onClick={() => { setProfileDrawerOpen(false); onNavigate('gst_letters'); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-left">
                <HardDrive className="h-4 w-4 text-muted-foreground" /> Go Drive &amp; Letters
              </button>
              <button type="button" onClick={() => { setProfileDrawerOpen(false); onNavigate('gst_tools'); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-left">
                <Calculator className="h-4 w-4 text-muted-foreground" /> Free GST Tools
              </button>
              <button type="button" onClick={() => { setProfileDrawerOpen(false); onNavigate('gst'); }} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted text-left">
                <Wrench className="h-4 w-4 text-muted-foreground" /> Classic GST View
              </button>
            </div>

            <div className="pt-4 border-t space-y-2">
              <div className="lg:hidden pb-2">{branchSelect}</div>
              <a
                href="https://wa.me/919791335351"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border text-xs font-semibold hover:bg-muted"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#00A878]" /> Quick Support (+91 97913 35351)
              </a>
              <Button variant="destructive" className="w-full" onClick={() => { setProfileDrawerOpen(false); onLogout(); }}>
                <LogOut className="h-4 w-4 mr-2" /> Log Out
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
