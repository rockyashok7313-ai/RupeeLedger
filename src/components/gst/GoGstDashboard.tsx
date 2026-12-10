import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import {
  RefreshCw, FileText, FileCheck, Truck, ShoppingCart, ArrowDownLeft, ArrowUpRight,
  BarChart2, Grid, ClipboardList, Wrench, FileMinus, FilePlus, Layers, Package
} from 'lucide-react';
import type { BusinessDocument, DocKind, IncomeEntry, LoginLogEntry, ProductMeta } from '@/lib/gst-suite-types';
import type { Client, Expense, InventoryItem, Invoice, Receipt } from '@/lib/types';
import { DOC_KIND_META, INDIAN_STATE_CODES, formatINR, getFinancialYearRange } from '@/lib/gst-tools';

interface Props {
  documents: BusinessDocument[];
  invoices: Invoice[];
  expenses: Expense[];
  incomes: IncomeEntry[];
  clients: Client[];
  inventory: InventoryItem[];
  productMeta: Record<string, ProductMeta>;
  receipts: Receipt[];
  loginLogs: LoginLogEntry[];
  financialYear: string;
  onNavigateModule: (tab: string) => void;
  onQuickCreateDoc: (kind: DocKind) => void;
}

const COLORS = ['#00A878', '#1B3A5F', '#0d9488', '#d97706', '#dc2626'];

export function GoGstDashboard({
  documents,
  invoices,
  expenses,
  incomes,
  clients,
  inventory,
  productMeta,
  receipts,
  loginLogs,
  financialYear,
  onNavigateModule,
  onQuickCreateDoc,
}: Props) {
  const [viewMode, setViewMode] = useState<'analytics' | 'quick_links'>('analytics');
  const [dateRangeFilter, setDateRangeFilter] = useState<'fy' | '30d' | '90d' | 'all'>('fy');
  const [lastUpdated, setLastUpdated] = useState(() => new Date());

  const fyRange = useMemo(() => getFinancialYearRange(financialYear), [financialYear]);
  const inWindow = (ts: number) => {
    if (dateRangeFilter === '30d') return ts >= Date.now() - 30 * 86400000;
    if (dateRangeFilter === '90d') return ts >= Date.now() - 90 * 86400000;
    if (dateRangeFilter === 'fy' && fyRange) return ts >= fyRange.start && ts <= fyRange.end;
    return true;
  };

  const metrics = useMemo(() => {
    const fyDocs = documents.filter((d) => inWindow(d.date) && d.status !== 'cancelled' && d.status !== 'draft');
    const saleDocs = fyDocs.filter((d) => ['tax_invoice', 'retail_pos', 'export_invoice', 'sez_invoice'].includes(d.docKind));
    const purchaseDocs = fyDocs.filter((d) => d.docKind === 'purchase_invoice');
    const creditNotes = fyDocs.filter((d) => d.docKind === 'credit_note');
    const debitNotes = fyDocs.filter((d) => d.docKind === 'debit_note');
    const fyLegacy = invoices.filter((i) => !documents.some((d) => d.id === i.id) && inWindow(i.date) && i.status !== 'draft');

    let totalSale = 0;
    let totalSaleGst = 0;
    let totalPurchase = 0;
    let totalPurchaseGst = 0;

    const monthlyMap = new Map<string, { month: string; sale: number; purchase: number; saleCount: number; purchaseCount: number; sortKey: number }>();
    const addMonth = (ts: number) => {
      const d = new Date(ts);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, {
          month: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
          sale: 0,
          purchase: 0,
          saleCount: 0,
          purchaseCount: 0,
          sortKey: d.getFullYear() * 100 + d.getMonth(),
        });
      }
      return monthlyMap.get(key)!;
    };

    const now = Date.now();
    const saleAging = { current: 0, d15: 0, d30: 0, d30plus: 0, total: 0 };
    const purchaseAging = { current: 0, d15: 0, d30: 0, d30plus: 0, total: 0 };
    const stateSales = new Map<string, number>();
    const partyCounts = new Map<string, number>();
    const productSales = new Map<string, { name: string; qty: number; amount: number }>();
    const customerTotals = new Map<string, number>();
    const vendorTotals = new Map<string, number>();

    const salesDueList: BusinessDocument[] = [];
    const purchaseDueList: BusinessDocument[] = [];

    for (const s of saleDocs) {
      totalSale += s.total;
      totalSaleGst += s.cgst + s.sgst + s.igst;
      const m = addMonth(s.date);
      m.sale += s.total;
      m.saleCount += 1;

      customerTotals.set(s.partyName, (customerTotals.get(s.partyName) || 0) + s.total);
      for (const it of s.items) {
        const cur = productSales.get(it.name) || { name: it.name, qty: 0, amount: 0 };
        cur.qty += it.quantity;
        cur.amount += it.amount;
        productSales.set(it.name, cur);
      }

      const due = Math.max(0, s.total - s.paidAmount);
      if (due > 0.01) {
        salesDueList.push(s);
        saleAging.total += due;
        const overdueDays = s.dueDate ? Math.floor((now - s.dueDate) / 86400000) : 0;
        if (overdueDays <= 0) saleAging.current += due;
        else if (overdueDays <= 15) saleAging.d15 += due;
        else if (overdueDays <= 30) saleAging.d30 += due;
        else saleAging.d30plus += due;
      }

      const code = (s.partyGstin || '').slice(0, 2);
      const stName = INDIAN_STATE_CODES[code] || s.placeOfSupply || 'Local / Other';
      stateSales.set(stName, (stateSales.get(stName) || 0) + s.total);
      partyCounts.set(s.partyName, (partyCounts.get(s.partyName) || 0) + 1);
    }

    for (const leg of fyLegacy) {
      totalSale += leg.total;
      totalSaleGst += leg.cgst + leg.sgst + leg.igst;
      const m = addMonth(leg.date);
      m.sale += leg.total;
      m.saleCount += 1;
      customerTotals.set(leg.clientName, (customerTotals.get(leg.clientName) || 0) + leg.total);
      if (leg.status !== 'paid') {
        saleAging.total += leg.total;
        saleAging.current += leg.total;
      }
      partyCounts.set(leg.clientName, (partyCounts.get(leg.clientName) || 0) + 1);
    }

    for (const p of purchaseDocs) {
      totalPurchase += p.total;
      totalPurchaseGst += p.cgst + p.sgst + p.igst;
      const m = addMonth(p.date);
      m.purchase += p.total;
      m.purchaseCount += 1;
      vendorTotals.set(p.partyName, (vendorTotals.get(p.partyName) || 0) + p.total);

      const due = Math.max(0, p.total - p.paidAmount);
      if (due > 0.01) {
        purchaseDueList.push(p);
        purchaseAging.total += due;
        const overdueDays = p.dueDate ? Math.floor((now - p.dueDate) / 86400000) : 0;
        if (overdueDays <= 0) purchaseAging.current += due;
        else if (overdueDays <= 15) purchaseAging.d15 += due;
        else if (overdueDays <= 30) purchaseAging.d30 += due;
        else purchaseAging.d30plus += due;
      }
    }

    const totalExpense = expenses.filter((e) => inWindow(e.date)).reduce((s, e) => s + e.amount, 0);
    const totalOtherIncome = incomes.filter((i) => inWindow(i.date)).reduce((s, i) => s + i.amount, 0);

    // Payment method breakdowns
    const fyReceipts = receipts.filter((r) => inWindow(r.date));
    const inwardCash = fyReceipts.filter((r) => /cash/i.test(r.paymentMethod)).reduce((s, r) => s + r.amount, 0);
    const inwardOnline = fyReceipts.filter((r) => !/cash/i.test(r.paymentMethod)).reduce((s, r) => s + r.amount, 0);
    const inwardCnote = creditNotes.reduce((s, c) => s + c.total, 0);
    const outwardCash = purchaseDocs.filter((p) => p.status === 'paid').reduce((s, p) => s + p.paidAmount, 0);
    const outwardDnote = debitNotes.reduce((s, d) => s + d.total, 0);

    // Inventory breakdown
    let totalQty = 0;
    let inStockCount = 0;
    let lowStockCount = 0;
    let zeroStockCount = 0;
    let negativeStockCount = 0;
    const lowStockList: InventoryItem[] = [];
    for (const item of inventory) {
      totalQty += item.currentStock;
      const threshold = productMeta[item.id]?.lowStockAlert ?? 5;
      if (item.currentStock < 0) {
        negativeStockCount++;
        lowStockList.push(item);
      } else if (item.currentStock === 0) {
        zeroStockCount++;
        lowStockList.push(item);
      } else if (item.currentStock <= threshold) {
        lowStockCount++;
        lowStockList.push(item);
      } else {
        inStockCount++;
      }
    }

    const sortedProducts = Array.from(productSales.values()).sort((a, b) => b.amount - a.amount);

    return {
      totalSale,
      totalSaleGst,
      totalPurchase,
      totalPurchaseGst,
      totalExpense,
      totalOtherIncome,
      saleAging,
      purchaseAging,
      inwardCash,
      inwardOnline,
      inwardCnote,
      outwardCash,
      outwardDnote,
      inventoryStats: { totalProducts: inventory.length, totalQty, inStockCount, lowStockCount, zeroStockCount, negativeStockCount },
      lowStockList: lowStockList.slice(0, 5),
      bestSelling: sortedProducts.slice(0, 5),
      leastSelling: [...sortedProducts].reverse().slice(0, 5),
      topCustomers: Array.from(customerTotals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
      topVendors: Array.from(vendorTotals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
      salesDueList: salesDueList.slice(0, 5),
      purchaseDueList: purchaseDueList.slice(0, 5),
      monthlySeries: Array.from(monthlyMap.values()).sort((a, b) => a.sortKey - b.sortKey).slice(-6),
      topStates: Array.from(stateSales.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5),
      expenseIncomeMix: [
        { name: 'Income / Sales', value: Math.max(0, totalSale + totalOtherIncome) },
        { name: 'Expenses & Purchases', value: Math.max(0, totalExpense + totalPurchase) },
      ],
      invoiceCount: saleDocs.length + fyLegacy.length,
    };
  }, [documents, invoices, expenses, incomes, inventory, productMeta, receipts, fyRange, dateRangeFilter]);

  // All 13 GoGSTBill Quick Link Cards
  const QUICK_LINKS: { label: string; desc: string; icon: React.ComponentType<{ className?: string }>; color: string; action: () => void }[] = [
    { label: 'Sale Invoice', desc: 'GST Tax Invoice', icon: FileText, color: 'text-[#00A878] bg-emerald-500/10', action: () => onQuickCreateDoc('tax_invoice') },
    { label: 'Purchase Invoice', desc: 'Supplier Bill & ITC', icon: ShoppingCart, color: 'text-amber-600 bg-amber-500/10', action: () => onQuickCreateDoc('purchase_invoice') },
    { label: 'Quotation', desc: 'Price Estimate', icon: FileCheck, color: 'text-blue-600 bg-blue-500/10', action: () => onQuickCreateDoc('quotation') },
    { label: 'Delivery Challan', desc: 'Goods Dispatch', icon: Truck, color: 'text-indigo-600 bg-indigo-500/10', action: () => onQuickCreateDoc('delivery_challan') },
    { label: 'Proforma', desc: 'Advance Proforma', icon: ClipboardList, color: 'text-cyan-600 bg-cyan-500/10', action: () => onQuickCreateDoc('proforma') },
    { label: 'Purchase Order', desc: 'Order to Vendor', icon: Package, color: 'text-orange-600 bg-orange-500/10', action: () => onQuickCreateDoc('purchase_order') },
    { label: 'Sale Order', desc: 'Confirmed Order', icon: Layers, color: 'text-teal-600 bg-teal-500/10', action: () => onQuickCreateDoc('sales_order') },
    { label: 'Job Work', desc: 'Outward Processing', icon: Wrench, color: 'text-slate-600 bg-slate-500/10', action: () => onQuickCreateDoc('job_work_out') },
    { label: 'Credit Note', desc: 'Sales Return', icon: FileMinus, color: 'text-emerald-700 bg-emerald-500/10', action: () => onQuickCreateDoc('credit_note') },
    { label: 'Debit Note', desc: 'Purchase Return', icon: FilePlus, color: 'text-rose-600 bg-rose-500/10', action: () => onQuickCreateDoc('debit_note') },
    { label: 'Service Request', desc: 'Repair / AMC Ticket', icon: Wrench, color: 'text-purple-600 bg-purple-500/10', action: () => onQuickCreateDoc('service_request') },
    { label: 'Inward Payment', desc: 'Receive from Party', icon: ArrowDownLeft, color: 'text-emerald-600 bg-emerald-500/10', action: () => onNavigateModule('gst_payments') },
    { label: 'Outward Payment', desc: 'Pay to Vendor', icon: ArrowUpRight, color: 'text-rose-600 bg-rose-500/10', action: () => onNavigateModule('gst_payments') },
  ];

  const renderAgingBar = (title: string, aging: { current: number; d15: number; d30: number; d30plus: number; total: number }, accentClass: string) => {
    const t = Math.max(aging.total, 1);
    return (
      <Card>
        <CardHeader className="pb-2">
          <div className="flex justify-between items-baseline">
            <CardTitle className="text-base">{title}</CardTitle>
            <span className={`font-mono font-bold text-lg ${accentClass}`}>{formatINR(aging.total)}</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="h-3 w-full rounded-full overflow-hidden bg-muted flex">
            <div style={{ width: `${(aging.current / t) * 100}%` }} className="bg-[#00A878]" />
            <div style={{ width: `${(aging.d15 / t) * 100}%` }} className="bg-amber-400" />
            <div style={{ width: `${(aging.d30 / t) * 100}%` }} className="bg-orange-500" />
            <div style={{ width: `${(aging.d30plus / t) * 100}%` }} className="bg-rose-600" />
          </div>
          <div className="grid grid-cols-4 gap-2 text-[11px]">
            <div><span className="inline-block h-2 w-2 rounded-full bg-[#00A878] mr-1" />Current<div className="font-mono font-semibold">{formatINR(aging.current)}</div></div>
            <div><span className="inline-block h-2 w-2 rounded-full bg-amber-400 mr-1" />1-15 Days<div className="font-mono font-semibold">{formatINR(aging.d15)}</div></div>
            <div><span className="inline-block h-2 w-2 rounded-full bg-orange-500 mr-1" />16-30 Days<div className="font-mono font-semibold">{formatINR(aging.d30)}</div></div>
            <div><span className="inline-block h-2 w-2 rounded-full bg-rose-600 mr-1" />30+ Days<div className="font-mono font-semibold">{formatINR(aging.d30plus)}</div></div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Bar: Analytics | Quick Links + Date Range + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card border rounded-xl px-4 py-2.5">
        <div className="inline-flex rounded-lg bg-muted p-1">
          <button
            type="button"
            onClick={() => setViewMode('analytics')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
              viewMode === 'analytics' ? 'bg-[#00A878] text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <BarChart2 className="h-3.5 w-3.5" /> Analytics
          </button>
          <button
            type="button"
            onClick={() => setViewMode('quick_links')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
              viewMode === 'quick_links' ? 'bg-[#00A878] text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Grid className="h-3.5 w-3.5" /> Quick Links
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <select
            aria-label="Dashboard Date Range"
            value={dateRangeFilter}
            onChange={(e) => setDateRangeFilter(e.target.value as any)}
            className="h-8 rounded-md border border-[#00A878]/40 bg-emerald-50/40 dark:bg-emerald-950/30 text-foreground px-2.5 text-xs font-semibold"
          >
            <option value="fy">F.Y. {financialYear}</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
          <span className="hidden sm:inline">Last Updated: {lastUpdated.toLocaleTimeString('en-IN')}</span>
          <Button size="sm" className="h-8 text-xs bg-[#00A878] hover:bg-[#059669] text-white" onClick={() => setLastUpdated(new Date())}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
          </Button>
        </div>
      </div>

      {viewMode === 'quick_links' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {QUICK_LINKS.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={tile.action}
                className="text-left p-4 rounded-xl border bg-card hover:border-[#00A878] hover:shadow-md transition-all group"
              >
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center mb-3 ${tile.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="font-semibold text-sm group-hover:text-[#00A878]">{tile.label}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{tile.desc}</div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {/* KPI Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-semibold text-muted-foreground uppercase">Sale ({metrics.invoiceCount} docs)</p>
                <p className="text-2xl font-bold font-mono mt-1 text-[#00A878]">{formatINR(metrics.totalSale)}</p>
                <p className="text-xs text-muted-foreground mt-1">+ GST: {formatINR(metrics.totalSaleGst)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-semibold text-muted-foreground uppercase">Purchase</p>
                <p className="text-2xl font-bold font-mono mt-1">{formatINR(metrics.totalPurchase)}</p>
                <p className="text-xs text-muted-foreground mt-1">+ GST (ITC): {formatINR(metrics.totalPurchaseGst)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-semibold text-muted-foreground uppercase">Inward Payment</p>
                <p className="text-2xl font-bold font-mono mt-1 text-[#00A878]">{formatINR(metrics.inwardCash + metrics.inwardOnline)}</p>
                <p className="text-[11px] text-muted-foreground mt-1">CASH: {formatINR(metrics.inwardCash)} · ONLINE: {formatINR(metrics.inwardOnline)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-semibold text-muted-foreground uppercase">Outward &amp; Expense</p>
                <p className="text-2xl font-bold font-mono mt-1 text-rose-600">{formatINR(metrics.totalExpense + metrics.outwardCash)}</p>
                <p className="text-[11px] text-muted-foreground mt-1">Exp: {formatINR(metrics.totalExpense)} · D.Note: {formatINR(metrics.outwardDnote)}</p>
              </CardContent>
            </Card>
          </div>

          {/* Inventory Summary Strip */}
          <Card>
            <CardContent className="py-3.5 px-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center">
              <div><p className="text-[11px] text-muted-foreground">Total Product</p><p className="text-lg font-mono font-bold">{metrics.inventoryStats.totalProducts}</p></div>
              <div><p className="text-[11px] text-muted-foreground">Total Quantity</p><p className="text-lg font-mono font-bold">{metrics.inventoryStats.totalQty}</p></div>
              <div><p className="text-[11px] text-muted-foreground">In Stock</p><p className="text-lg font-mono font-bold text-[#00A878]">{metrics.inventoryStats.inStockCount}</p></div>
              <div><p className="text-[11px] text-muted-foreground">Low Stock</p><p className="text-lg font-mono font-bold text-amber-600">{metrics.inventoryStats.lowStockCount}</p></div>
              <div><p className="text-[11px] text-muted-foreground">Zero Stock</p><p className="text-lg font-mono font-bold text-slate-500">{metrics.inventoryStats.zeroStockCount}</p></div>
              <div><p className="text-[11px] text-muted-foreground">Negative Stock</p><p className="text-lg font-mono font-bold text-rose-600">{metrics.inventoryStats.negativeStockCount}</p></div>
            </CardContent>
          </Card>

          {/* Receivables & Payables Aging Bars */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {renderAgingBar('Sales Outstanding (Receivables)', metrics.saleAging, 'text-[#00A878]')}
            {renderAgingBar('Purchase Outstanding (Payables)', metrics.purchaseAging, 'text-rose-600')}
          </div>

          {/* Invoice Amount Summary & Invoice Count Summary + State-wise */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Invoice Amount Summary</CardTitle>
                <CardDescription>Sale vs Purchase value</CardDescription>
              </CardHeader>
              <CardContent className="h-[220px]">
                {metrics.monthlySeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center border border-dashed rounded-lg text-xs text-muted-foreground">No invoices in range</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" fontSize={10} />
                      <YAxis fontSize={10} tickFormatter={(v) => `₹${v}`} />
                      <Tooltip formatter={(v) => formatINR(Number(v))} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="sale" name="Sale" fill="#00A878" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="purchase" name="Purchase" fill="#1B3A5F" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Invoice Count Summary</CardTitle>
                <CardDescription>Sale vs Purchase count</CardDescription>
              </CardHeader>
              <CardContent className="h-[220px]">
                {metrics.monthlySeries.length === 0 ? (
                  <div className="h-full flex items-center justify-center border border-dashed rounded-lg text-xs text-muted-foreground">No counts yet</div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" fontSize={10} />
                      <YAxis fontSize={10} allowDecimals={false} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="saleCount" name="Sale Docs" fill="#0d9488" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="purchaseCount" name="Purchase Docs" fill="#d97706" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Top Sale States &amp; Cash Mix</CardTitle>
                <CardDescription>By GSTIN Place of Supply</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {metrics.topStates.length === 0 ? (
                  <div className="h-[90px] flex items-center justify-center border border-dashed rounded-lg text-xs text-muted-foreground">No state sales yet</div>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {metrics.topStates.map(([st, val]) => (
                      <div key={st} className="flex justify-between">
                        <span className="truncate">{st}</span>
                        <span className="font-mono font-semibold">{formatINR(val)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="h-[100px] pt-2 border-t">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={metrics.expenseIncomeMix} dataKey="value" nameKey="name" innerRadius={24} outerRadius={40} paddingAngle={3}>
                        {metrics.expenseIncomeMix.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => formatINR(Number(v))} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Top 5 Rankings Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Best Selling Products</CardTitle>
                <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigateModule('gst_reports')}>View All</Button>
              </CardHeader>
              <CardContent className="text-xs space-y-1.5">
                {metrics.bestSelling.length === 0 ? <p className="text-muted-foreground">No sales items yet.</p> : metrics.bestSelling.map((p) => (
                  <div key={p.name} className="flex justify-between">
                    <span className="truncate">{p.name} ({p.qty})</span>
                    <span className="font-mono font-semibold">{formatINR(p.amount)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Top Customers</CardTitle>
                <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigateModule('gst_parties')}>View All</Button>
              </CardHeader>
              <CardContent className="text-xs space-y-1.5">
                {metrics.topCustomers.length === 0 ? <p className="text-muted-foreground">No customer sales yet.</p> : metrics.topCustomers.map(([name, val]) => (
                  <div key={name} className="flex justify-between">
                    <span className="truncate">{name}</span>
                    <span className="font-mono font-semibold text-[#00A878]">{formatINR(val)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Low Stock Alerts</CardTitle>
                <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigateModule('gst_inventory')}>View All</Button>
              </CardHeader>
              <CardContent className="text-xs space-y-1.5">
                {metrics.lowStockList.length === 0 ? <p className="text-muted-foreground">All products adequately stocked.</p> : metrics.lowStockList.map((i) => (
                  <div key={i.id} className="flex justify-between">
                    <span className="truncate">{i.name}</span>
                    <Badge variant="outline" className="text-amber-600 font-mono">{i.currentStock}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Due Tables: Sales Invoice Due & Purchase Invoice Due */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Sales Invoice Due</CardTitle>
                <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigateModule('gst_payments')}>Collect Payment</Button>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-y text-muted-foreground">
                    <tr><th className="p-2 text-left">Invoice No</th><th className="p-2 text-left">Company</th><th className="p-2 text-left">Due Date</th><th className="p-2 text-right">Remaining</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {metrics.salesDueList.length === 0 ? <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">No pending receivables.</td></tr> : metrics.salesDueList.map((d) => (
                      <tr key={d.id}>
                        <td className="p-2 font-mono font-semibold">{d.docNumber}</td>
                        <td className="p-2 truncate max-w-[140px]">{d.partyName}</td>
                        <td className="p-2">{d.dueDate ? new Date(d.dueDate).toLocaleDateString('en-IN') : '-'}</td>
                        <td className="p-2 text-right font-mono font-bold text-[#00A878]">{formatINR(d.total - d.paidAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Purchase Invoice Due</CardTitle>
                <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => onNavigateModule('gst_payments')}>Record Payout</Button>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-y text-muted-foreground">
                    <tr><th className="p-2 text-left">Bill No</th><th className="p-2 text-left">Vendor</th><th className="p-2 text-left">Due Date</th><th className="p-2 text-right">Remaining</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {metrics.purchaseDueList.length === 0 ? <tr><td colSpan={4} className="p-4 text-center text-muted-foreground">No pending payables.</td></tr> : metrics.purchaseDueList.map((d) => (
                      <tr key={d.id}>
                        <td className="p-2 font-mono font-semibold">{d.docNumber}</td>
                        <td className="p-2 truncate max-w-[140px]">{d.partyName}</td>
                        <td className="p-2">{d.dueDate ? new Date(d.dueDate).toLocaleDateString('en-IN') : '-'}</td>
                        <td className="p-2 text-right font-mono font-bold text-rose-600">{formatINR(d.total - d.paidAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>

          {/* Login Activity Summary */}
          <Card>
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Login Activity (Last 30 Days)</CardTitle>
              <span className="text-xs text-muted-foreground">{loginLogs.length} recorded session(s)</span>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2 text-xs">
              {loginLogs.length === 0 ? (
                <span className="text-muted-foreground">Active session authenticated. Staff &amp; multi-device login events appear here.</span>
              ) : (
                loginLogs.slice(0, 6).map((l) => (
                  <Badge key={l.id} variant={l.status === 'Success' ? 'secondary' : 'destructive'}>
                    {l.actor} · {l.method} · {new Date(l.timestamp).toLocaleDateString('en-IN')}
                  </Badge>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
