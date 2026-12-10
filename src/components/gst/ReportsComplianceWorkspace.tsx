import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, FileSpreadsheet, FileCode2, BarChart3, Upload } from 'lucide-react';
import type { BusinessDocument, ProductMeta } from '@/lib/gst-suite-types';
import type { BusinessProfile, Expense, InventoryItem, Invoice } from '@/lib/types';
import { DOC_KIND_META, downloadTextFile, exportTallyXML, formatINR } from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';

interface Props {
  documents: BusinessDocument[];
  invoices: Invoice[];
  expenses: Expense[];
  inventory?: InventoryItem[];
  productMeta?: Record<string, ProductMeta>;
  businessProfile: BusinessProfile;
  financialYear: string;
  onLogActivity: (action: 'Export', target: string, details: string) => void;
}

interface Gstr2bEntry {
  ctin: string;
  inum: string;
  dt: string;
  val: number;
  tax: number;
}

export function ReportsComplianceWorkspace({
  documents,
  invoices,
  expenses,
  inventory = [],
  productMeta = {},
  businessProfile,
  financialYear,
  onLogActivity,
}: Props) {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  const [pnlView, setPnlView] = useState<'summary' | 'bill' | 'product' | 'customer' | 'day'>('summary');
  const [gstr2bRows, setGstr2bRows] = useState<Gstr2bEntry[]>([]);
  const [gstr2bFilter, setGstr2bFilter] = useState<'all' | 'matched' | 'partial' | 'missing_2b' | 'missing_pur'>('all');

  const [yearNum, monthNum] = selectedMonth.split('-').map(Number);

  const monthSales = useMemo(
    () =>
      documents.filter((d) => {
        const dt = new Date(d.date);
        return (
          dt.getFullYear() === yearNum &&
          dt.getMonth() + 1 === monthNum &&
          d.status !== 'draft' &&
          d.status !== 'cancelled' &&
          ['tax_invoice', 'retail_pos', 'export_invoice', 'sez_invoice', 'credit_note'].includes(d.docKind)
        );
      }),
    [documents, yearNum, monthNum],
  );

  const monthPurchases = useMemo(
    () =>
      documents.filter((d) => {
        const dt = new Date(d.date);
        return (
          dt.getFullYear() === yearNum &&
          dt.getMonth() + 1 === monthNum &&
          d.status !== 'draft' &&
          d.status !== 'cancelled' &&
          ['purchase_invoice', 'debit_note'].includes(d.docKind)
        );
      }),
    [documents, yearNum, monthNum],
  );

  const monthExpenses = useMemo(
    () =>
      expenses.filter((e) => {
        const dt = new Date(e.date);
        return dt.getFullYear() === yearNum && dt.getMonth() + 1 === monthNum;
      }),
    [expenses, yearNum, monthNum],
  );

  const gstrSummary = useMemo(() => {
    const out = { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
    for (const s of monthSales) {
      const sign = s.docKind === 'credit_note' ? -1 : 1;
      out.taxable += sign * s.subtotal;
      out.cgst += sign * s.cgst;
      out.sgst += sign * s.sgst;
      out.igst += sign * s.igst;
      out.total += sign * s.total;
    }
    const itc = { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
    for (const p of monthPurchases) {
      const sign = p.docKind === 'debit_note' ? -1 : 1;
      itc.taxable += sign * p.subtotal;
      itc.cgst += sign * p.cgst;
      itc.sgst += sign * p.sgst;
      itc.igst += sign * p.igst;
      itc.total += sign * p.total;
    }
    for (const e of monthExpenses) {
      itc.taxable += Math.max(0, e.amount - (e.cgst + e.sgst + e.igst));
      itc.cgst += e.cgst;
      itc.sgst += e.sgst;
      itc.igst += e.igst;
      itc.total += e.amount;
    }
    return {
      out,
      itc,
      netPayable: {
        cgst: Math.max(0, out.cgst - itc.cgst),
        sgst: Math.max(0, out.sgst - itc.sgst),
        igst: Math.max(0, out.igst - itc.igst),
      },
    };
  }, [monthSales, monthPurchases, monthExpenses]);

  const hsnSummary = useMemo(() => {
    const map = new Map<string, { hsn: string; qty: number; taxable: number; tax: number; total: number }>();
    for (const s of monthSales) {
      for (const item of s.items) {
        const key = item.hsnCode || 'UNSPECIFIED';
        const cur = map.get(key) || { hsn: key, qty: 0, taxable: 0, tax: 0, total: 0 };
        const grossAfterDisc = Math.max(0, item.quantity * item.rate * (1 - (item.discountPercent || 0) / 100));
        const rateSum = (item.taxPercent || 0) + (item.cessPercent || 0);
        const base = s.gstCalculationType === 'including' && rateSum > 0 ? grossAfterDisc / (1 + rateSum / 100) : grossAfterDisc;
        cur.qty += item.quantity;
        cur.taxable += base;
        cur.tax += (base * item.taxPercent) / 100;
        cur.total += item.amount;
        map.set(key, cur);
      }
    }
    return Array.from(map.values());
  }, [monthSales]);

  // Comprehensive P&L Analytics (Summary, Bill-Wise, Product-Wise, Customer-Wise, Day-Wise)
  const pnlBreakdowns = useMemo(() => {
    const saleDocs = documents.filter((d) => ['tax_invoice', 'retail_pos', 'export_invoice', 'sez_invoice'].includes(d.docKind) && d.status !== 'cancelled');
    const purchaseDocs = documents.filter((d) => d.docKind === 'purchase_invoice' && d.status !== 'cancelled');
    const salesTotal = saleDocs.reduce((s, d) => s + d.subtotal, 0)
      + invoices.filter((i) => !documents.some((d) => d.id === i.id) && i.status !== 'draft').reduce((s, i) => s + i.subtotal, 0);
    const purchaseTotal = purchaseDocs.reduce((s, d) => s + d.subtotal, 0);
    const expenseTotal = expenses.reduce((s, e) => s + e.amount, 0);

    const costByProduct = new Map<string, number>();
    for (const inv of inventory) {
      costByProduct.set(inv.name.toLowerCase(), productMeta[inv.id]?.purchasePrice || inv.basePrice * 0.75);
    }

    const billWise = saleDocs.map((d) => {
      const estCost = d.items.reduce((s, it) => {
        const unitCost = (it.inventoryId ? productMeta[it.inventoryId]?.purchasePrice : undefined) ?? costByProduct.get(it.name.toLowerCase()) ?? it.rate * 0.75;
        return s + unitCost * it.quantity;
      }, 0);
      return { docNumber: d.docNumber, date: d.date, party: d.partyName, sale: d.subtotal, cost: estCost, profit: d.subtotal - estCost };
    });

    const prodMap = new Map<string, { name: string; qty: number; sale: number; cost: number; profit: number }>();
    const custMap = new Map<string, { party: string; bills: number; sale: number; profit: number }>();
    const dayMap = new Map<string, { day: string; sale: number; profit: number }>();

    for (const b of billWise) {
      const c = custMap.get(b.party) || { party: b.party, bills: 0, sale: 0, profit: 0 };
      c.bills += 1;
      c.sale += b.sale;
      c.profit += b.profit;
      custMap.set(b.party, c);

      const dk = new Date(b.date).toLocaleDateString('en-IN');
      const dy = dayMap.get(dk) || { day: dk, sale: 0, profit: 0 };
      dy.sale += b.sale;
      dy.profit += b.profit;
      dayMap.set(dk, dy);
    }

    for (const d of saleDocs) {
      for (const it of d.items) {
        const unitCost = (it.inventoryId ? productMeta[it.inventoryId]?.purchasePrice : undefined) ?? costByProduct.get(it.name.toLowerCase()) ?? it.rate * 0.75;
        const p = prodMap.get(it.name) || { name: it.name, qty: 0, sale: 0, cost: 0, profit: 0 };
        const base = it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100);
        p.qty += it.quantity;
        p.sale += base;
        p.cost += unitCost * it.quantity;
        p.profit += base - unitCost * it.quantity;
        prodMap.set(it.name, p);
      }
    }

    return {
      salesTotal,
      purchaseTotal,
      expenseTotal,
      netProfit: salesTotal - purchaseTotal - expenseTotal,
      billWise,
      productWise: Array.from(prodMap.values()),
      customerWise: Array.from(custMap.values()),
      dayWise: Array.from(dayMap.values()),
    };
  }, [documents, invoices, expenses, inventory, productMeta]);

  // GSTR-2B Reconciliation comparison
  const gstr2bReconciled = useMemo(() => {
    const results: {
      docNo: string;
      gstin: string;
      bookVal: number;
      portalVal: number;
      status: 'matched' | 'partial' | 'missing_2b' | 'missing_pur';
    }[] = [];
    const matched2b = new Set<string>();

    for (const p of monthPurchases) {
      const match = gstr2bRows.find(
        (r) => r.inum.toLowerCase() === (p.poRefNo || p.docNumber).toLowerCase() || (p.partyGstin && r.ctin === p.partyGstin && Math.abs(r.val - p.total) < 5),
      );
      if (!match) {
        results.push({ docNo: p.docNumber, gstin: p.partyGstin || '-', bookVal: p.total, portalVal: 0, status: 'missing_2b' });
      } else {
        matched2b.add(match.inum);
        const exact = Math.abs(match.val - p.total) < 1;
        results.push({ docNo: p.docNumber, gstin: p.partyGstin || match.ctin, bookVal: p.total, portalVal: match.val, status: exact ? 'matched' : 'partial' });
      }
    }
    for (const r of gstr2bRows) {
      if (!matched2b.has(r.inum)) {
        results.push({ docNo: r.inum, gstin: r.ctin, bookVal: 0, portalVal: r.val, status: 'missing_pur' });
      }
    }
    return results.filter((row) => gstr2bFilter === 'all' || row.status === gstr2bFilter);
  }, [monthPurchases, gstr2bRows, gstr2bFilter]);

  const handleUploadGstr2bJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result || '{}'));
        const b2b = json?.data?.docdata?.b2b || json?.b2b || [];
        const extracted: Gstr2bEntry[] = [];
        for (const sup of b2b) {
          for (const inv of sup.inv || []) {
            extracted.push({
              ctin: sup.ctin || '',
              inum: inv.inum || '',
              dt: inv.dt || '',
              val: Number(inv.val || 0),
              tax: Number(inv.cgst || 0) + Number(inv.sgst || 0) + Number(inv.igst || 0),
            });
          }
        }
        setGstr2bRows(extracted);
        toast({ title: 'GSTR-2B Loaded', description: `Parsed ${extracted.length} supplier invoice(s) for reconciliation.` });
      } catch {
        toast({ title: 'Invalid GSTR-2B JSON', description: 'Upload an official GSTR-2B JSON file.', variant: 'destructive' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadGstr1Json = () => {
    const payload = {
      gstin: businessProfile.gstin || 'UNREGISTERED',
      fp: `${String(monthNum).padStart(2, '0')}${yearNum}`,
      b2b: monthSales
        .filter((s) => s.partyGstin && s.partyGstin.length === 15)
        .map((s) => ({
          ctin: s.partyGstin,
          inv: [{ inum: s.docNumber, idt: new Date(s.date).toLocaleDateString('en-GB'), val: s.total, txval: s.subtotal, cgst: s.cgst, sgst: s.sgst, igst: s.igst }],
        })),
      b2cs: monthSales
        .filter((s) => !s.partyGstin || s.partyGstin.length !== 15)
        .map((s) => ({ inum: s.docNumber, txval: s.subtotal, cgst: s.cgst, sgst: s.sgst, igst: s.igst })),
      hsn: { data: hsnSummary },
    };
    downloadTextFile(JSON.stringify(payload, null, 2), `GSTR1_${selectedMonth}.json`, 'application/json');
    onLogActivity('Export', `GSTR1_${selectedMonth}.json`, 'Exported GSTR-1 JSON');
  };

  const handleDownloadGstr3bJson = () => {
    const payload = {
      gstin: businessProfile.gstin || 'UNREGISTERED',
      ret_period: `${String(monthNum).padStart(2, '0')}${yearNum}`,
      sup_details: { osup_det: gstrSummary.out },
      itc_elg: { itc_avl: gstrSummary.itc },
      tax_pmt: gstrSummary.netPayable,
    };
    downloadTextFile(JSON.stringify(payload, null, 2), `GSTR3B_${selectedMonth}.json`, 'application/json');
    onLogActivity('Export', `GSTR3B_${selectedMonth}.json`, 'Exported GSTR-3B JSON');
  };

  const handleExportTally = () => {
    const xml = exportTallyXML(documents, businessProfile.companyName);
    downloadTextFile(xml, `Tally_Vouchers_${financialYear}.xml`, 'application/xml');
    onLogActivity('Export', 'Tally XML', `Exported ${documents.length} vouchers for TallyPrime`);
  };

  const handleExportRegisterCsv = () => {
    const header = 'DocNumber,Type,Date,Party,GSTIN,Taxable,CGST,SGST,IGST,Total,Paid,Status';
    const rows = documents.map((d) =>
      [d.docNumber, DOC_KIND_META[d.docKind].shortLabel, new Date(d.date).toLocaleDateString('en-IN'), d.partyName, d.partyGstin || '', d.subtotal, d.cgst, d.sgst, d.igst, d.total, d.paidAmount, d.status]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
    downloadTextFile([header, ...rows].join('\n'), `Business_Register_${financialYear}.csv`, 'text/csv;charset=utf-8');
    onLogActivity('Export', 'Business Register CSV', `Exported ${documents.length} documents`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-semibold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" /> Business Reports, P&amp;L, GST Returns &amp; Tally
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            GSTR-1, GSTR-2B Reconciliation, GSTR-3B, HSN Summary, Bill/Product/Party/Day P&amp;L, Stock FIFO, Daybook &amp; Tally XML.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <Button variant="outline" size="sm" onClick={handleExportRegisterCsv}>
            <FileSpreadsheet className="h-4 w-4 mr-1.5" /> Export Excel/CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportTally}>
            <FileCode2 className="h-4 w-4 mr-1.5" /> Tally XML Export
          </Button>
        </div>
      </div>

      <Tabs defaultValue="gstr" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="gstr">GSTR-1 &amp; GSTR-3B</TabsTrigger>
          <TabsTrigger value="gstr2b">GSTR-2B Reconciliation</TabsTrigger>
          <TabsTrigger value="pnl">Profit &amp; Loss (5 Views)</TabsTrigger>
          <TabsTrigger value="hsn">HSN Summary ({hsnSummary.length})</TabsTrigger>
          <TabsTrigger value="stock_daybook">Stock Valuation &amp; Daybook</TabsTrigger>
        </TabsList>

        <TabsContent value="gstr" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">GSTR-1 (Outward Sales)</CardTitle>
                <CardDescription>{monthSales.length} taxable / credit documents</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Taxable Value</span><span className="font-mono font-semibold">{formatINR(gstrSummary.out.taxable)}</span></div>
                <div className="flex justify-between"><span>CGST + SGST</span><span className="font-mono">{formatINR(gstrSummary.out.cgst + gstrSummary.out.sgst)}</span></div>
                <div className="flex justify-between"><span>IGST</span><span className="font-mono">{formatINR(gstrSummary.out.igst)}</span></div>
                <Button size="sm" className="w-full mt-2 bg-[#00A878] hover:bg-[#059669] text-white" onClick={handleDownloadGstr1Json}>
                  <Download className="h-3.5 w-3.5 mr-1.5" /> Download GSTR-1 JSON
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">GSTR-2B (Input Tax Credit)</CardTitle>
                <CardDescription>{monthPurchases.length} purchase bills + {monthExpenses.length} expenses</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Eligible Base</span><span className="font-mono font-semibold">{formatINR(gstrSummary.itc.taxable)}</span></div>
                <div className="flex justify-between"><span>ITC CGST + SGST</span><span className="font-mono text-credit">{formatINR(gstrSummary.itc.cgst + gstrSummary.itc.sgst)}</span></div>
                <div className="flex justify-between"><span>ITC IGST</span><span className="font-mono text-credit">{formatINR(gstrSummary.itc.igst)}</span></div>
              </CardContent>
            </Card>

            <Card className="border-primary/30 bg-primary/[0.02]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">GSTR-3B Net Liability</CardTitle>
                <CardDescription>Output Tax minus Input Tax Credit</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Net CGST Payable</span><span className="font-mono font-bold">{formatINR(gstrSummary.netPayable.cgst)}</span></div>
                <div className="flex justify-between"><span>Net SGST Payable</span><span className="font-mono font-bold">{formatINR(gstrSummary.netPayable.sgst)}</span></div>
                <div className="flex justify-between"><span>Net IGST Payable</span><span className="font-mono font-bold">{formatINR(gstrSummary.netPayable.igst)}</span></div>
                <Button size="sm" variant="outline" className="w-full mt-2" onClick={handleDownloadGstr3bJson}>
                  <Download className="h-3.5 w-3.5 mr-1.5" /> Download GSTR-3B JSON
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="gstr2b" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">GSTR-2B Portal JSON Reconciliation</CardTitle>
                <CardDescription>Upload your GSTR-2B JSON from GST portal to match against recorded Purchase Bills</CardDescription>
              </div>
              <label className="inline-flex items-center justify-center h-9 px-3.5 rounded-md bg-[#00A878] text-white text-xs font-semibold cursor-pointer hover:bg-[#059669]">
                <Upload className="h-3.5 w-3.5 mr-1.5" /> Upload GSTR-2B JSON
                <input type="file" accept=".json" className="hidden" onChange={handleUploadGstr2bJson} />
              </label>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['all', 'All'],
                  ['matched', 'Exact Matched'],
                  ['partial', 'Partially Matched'],
                  ['missing_2b', 'Missing in 2B'],
                  ['missing_pur', 'Missing in Purchase'],
                ] as const).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setGstr2bFilter(k)}
                    className={`px-3 py-1 rounded-md text-xs font-medium border ${
                      gstr2bFilter === k ? 'bg-[#00A878] text-white border-[#00A878]' : 'bg-card text-muted-foreground'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b uppercase text-muted-foreground">
                    <tr><th className="p-2.5 text-left">Bill No</th><th className="p-2.5 text-left">Supplier GSTIN</th><th className="p-2.5 text-right">Books Value</th><th className="p-2.5 text-right">2B Portal Value</th><th className="p-2.5 text-left">Match Status</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {gstr2bReconciled.length === 0 ? (
                      <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No purchase bills or GSTR-2B entries for {selectedMonth}.</td></tr>
                    ) : (
                      gstr2bReconciled.map((r, i) => (
                        <tr key={i}>
                          <td className="p-2.5 font-mono font-semibold">{r.docNo}</td>
                          <td className="p-2.5 font-mono">{r.gstin}</td>
                          <td className="p-2.5 text-right font-mono">{formatINR(r.bookVal)}</td>
                          <td className="p-2.5 text-right font-mono">{formatINR(r.portalVal)}</td>
                          <td className="p-2.5">
                            <Badge variant={r.status === 'matched' ? 'default' : 'destructive'}>{r.status.replace('_', ' ')}</Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pnl" className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {([
              ['summary', 'Summary P&L'],
              ['bill', 'Bill Wise P&L'],
              ['product', 'Product Wise P&L'],
              ['customer', 'Customer Wise P&L'],
              ['day', 'Day Wise P&L'],
            ] as const).map(([k, lbl]) => (
              <Button key={k} size="sm" variant={pnlView === k ? 'default' : 'outline'} onClick={() => setPnlView(k)}>
                {lbl}
              </Button>
            ))}
          </div>

          {pnlView === 'summary' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Total Sales (Excl. GST)</p><p className="text-2xl font-bold font-mono text-credit mt-1">{formatINR(pnlBreakdowns.salesTotal)}</p></CardContent></Card>
              <Card><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Total Purchases</p><p className="text-2xl font-bold font-mono mt-1">{formatINR(pnlBreakdowns.purchaseTotal)}</p></CardContent></Card>
              <Card><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Operating Expenses</p><p className="text-2xl font-bold font-mono text-debit mt-1">{formatINR(pnlBreakdowns.expenseTotal)}</p></CardContent></Card>
              <Card className="border-primary/30"><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Net Profit / Loss</p><p className={`text-2xl font-bold font-mono mt-1 ${pnlBreakdowns.netProfit >= 0 ? 'text-credit' : 'text-debit'}`}>{formatINR(pnlBreakdowns.netProfit)}</p></CardContent></Card>
            </div>
          )}

          {pnlView === 'bill' && (
            <Card><CardContent className="p-0 overflow-x-auto"><table className="w-full text-xs"><thead className="bg-muted/50 border-b"><tr><th className="p-3 text-left">Invoice #</th><th className="p-3 text-left">Customer</th><th className="p-3 text-right">Sale</th><th className="p-3 text-right">Est. Cost</th><th className="p-3 text-right">Profit</th></tr></thead><tbody className="divide-y">{pnlBreakdowns.billWise.map((b, i) => <tr key={i}><td className="p-3 font-mono font-semibold">{b.docNumber}</td><td className="p-3">{b.party}</td><td className="p-3 text-right font-mono">{formatINR(b.sale)}</td><td className="p-3 text-right font-mono">{formatINR(b.cost)}</td><td className={`p-3 text-right font-mono font-bold ${b.profit >= 0 ? 'text-credit' : 'text-debit'}`}>{formatINR(b.profit)}</td></tr>)}</tbody></table></CardContent></Card>
          )}
          {pnlView === 'product' && (
            <Card><CardContent className="p-0 overflow-x-auto"><table className="w-full text-xs"><thead className="bg-muted/50 border-b"><tr><th className="p-3 text-left">Product</th><th className="p-3 text-right">Qty Sold</th><th className="p-3 text-right">Sale</th><th className="p-3 text-right">Cost</th><th className="p-3 text-right">Profit</th></tr></thead><tbody className="divide-y">{pnlBreakdowns.productWise.map((p, i) => <tr key={i}><td className="p-3 font-medium">{p.name}</td><td className="p-3 text-right font-mono">{p.qty}</td><td className="p-3 text-right font-mono">{formatINR(p.sale)}</td><td className="p-3 text-right font-mono">{formatINR(p.cost)}</td><td className={`p-3 text-right font-mono font-bold ${p.profit >= 0 ? 'text-credit' : 'text-debit'}`}>{formatINR(p.profit)}</td></tr>)}</tbody></table></CardContent></Card>
          )}
          {pnlView === 'customer' && (
            <Card><CardContent className="p-0 overflow-x-auto"><table className="w-full text-xs"><thead className="bg-muted/50 border-b"><tr><th className="p-3 text-left">Customer</th><th className="p-3 text-right">Bills</th><th className="p-3 text-right">Total Sale</th><th className="p-3 text-right">Est. Profit</th></tr></thead><tbody className="divide-y">{pnlBreakdowns.customerWise.map((c, i) => <tr key={i}><td className="p-3 font-medium">{c.party}</td><td className="p-3 text-right font-mono">{c.bills}</td><td className="p-3 text-right font-mono">{formatINR(c.sale)}</td><td className={`p-3 text-right font-mono font-bold ${c.profit >= 0 ? 'text-credit' : 'text-debit'}`}>{formatINR(c.profit)}</td></tr>)}</tbody></table></CardContent></Card>
          )}
          {pnlView === 'day' && (
            <Card><CardContent className="p-0 overflow-x-auto"><table className="w-full text-xs"><thead className="bg-muted/50 border-b"><tr><th className="p-3 text-left">Date</th><th className="p-3 text-right">Sale</th><th className="p-3 text-right">Est. Profit</th></tr></thead><tbody className="divide-y">{pnlBreakdowns.dayWise.map((d, i) => <tr key={i}><td className="p-3">{d.day}</td><td className="p-3 text-right font-mono">{formatINR(d.sale)}</td><td className={`p-3 text-right font-mono font-bold ${d.profit >= 0 ? 'text-credit' : 'text-debit'}`}>{formatINR(d.profit)}</td></tr>)}</tbody></table></CardContent></Card>
          )}
        </TabsContent>

        <TabsContent value="hsn">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">HSN / SAC</th>
                    <th className="p-3 text-right">Total Qty</th>
                    <th className="p-3 text-right">Taxable Value</th>
                    <th className="p-3 text-right">Tax Amount</th>
                    <th className="p-3 text-right">Total Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {hsnSummary.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No HSN line items in {selectedMonth}.</td></tr>
                  ) : (
                    hsnSummary.map((h) => (
                      <tr key={h.hsn}>
                        <td className="p-3 font-mono font-bold">{h.hsn}</td>
                        <td className="p-3 text-right font-mono">{h.qty}</td>
                        <td className="p-3 text-right font-mono">{formatINR(h.taxable)}</td>
                        <td className="p-3 text-right font-mono">{formatINR(h.tax)}</td>
                        <td className="p-3 text-right font-mono font-semibold">{formatINR(h.total)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stock_daybook" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Stock Valuation Report (FIFO / Current)</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b"><tr><th className="p-2.5 text-left">Product</th><th className="p-2.5 text-right">Qty</th><th className="p-2.5 text-right">Buy Rate</th><th className="p-2.5 text-right">Stock Value</th></tr></thead>
                <tbody className="divide-y">
                  {inventory.length === 0 ? <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No stock items.</td></tr> : inventory.map((item) => {
                    const buy = productMeta[item.id]?.purchasePrice || item.basePrice;
                    return (
                      <tr key={item.id}>
                        <td className="p-2.5 font-medium">{item.name}</td>
                        <td className="p-2.5 text-right font-mono">{item.currentStock}</td>
                        <td className="p-2.5 text-right font-mono">{formatINR(buy)}</td>
                        <td className="p-2.5 text-right font-mono font-semibold">{formatINR(item.currentStock * buy)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Chronological Daybook ({documents.length} Docs)</CardTitle></CardHeader>
            <CardContent className="p-0 overflow-x-auto max-h-[360px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b sticky top-0"><tr><th className="p-2.5 text-left">Date</th><th className="p-2.5 text-left">Doc #</th><th className="p-2.5 text-left">Party</th><th className="p-2.5 text-right">Amount</th></tr></thead>
                <tbody className="divide-y">
                  {documents.slice(0, 50).map((d) => (
                    <tr key={d.id}>
                      <td className="p-2.5">{new Date(d.date).toLocaleDateString('en-IN')}</td>
                      <td className="p-2.5 font-mono">{d.docNumber}</td>
                      <td className="p-2.5 truncate max-w-[140px]">{d.partyName}</td>
                      <td className="p-2.5 text-right font-mono font-semibold">{formatINR(d.total, d.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
