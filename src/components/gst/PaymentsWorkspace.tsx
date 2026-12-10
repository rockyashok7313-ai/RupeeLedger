import React, { useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowDownLeft, ArrowUpRight, Bell, CheckCircle2, CreditCard, Mail, MessageSquare, Plus, Printer, Trash2
} from 'lucide-react';
import type { AdvancePayment, BusinessDocument, SuiteSettings } from '@/lib/gst-suite-types';
import type { BusinessProfile, Client, Receipt } from '@/lib/types';
import { DOC_KIND_META, formatINR, numberToIndianWords } from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';

interface Props {
  documents: BusinessDocument[];
  onUpdateDocument: (doc: BusinessDocument) => void;
  receipts: Receipt[];
  setReceipts: (r: Receipt[]) => void;
  advances: AdvancePayment[];
  onSaveAdvance: (adv: AdvancePayment) => void;
  onDeleteAdvance: (id: string) => void;
  clients: Client[];
  businessProfile: BusinessProfile;
  suiteSettings: SuiteSettings;
  canAdd?: boolean;
  onLogActivity: (action: 'Create' | 'Delete' | 'Print', target: string, details: string) => void;
}

export function PaymentsWorkspace({
  documents,
  onUpdateDocument,
  receipts,
  setReceipts,
  advances,
  onSaveAdvance,
  onDeleteAdvance,
  clients,
  businessProfile,
  suiteSettings,
  canAdd = true,
  onLogActivity,
}: Props) {
  // Payment Receipt / Outward Payment form
  const [direction, setDirection] = useState<'inward' | 'outward'>('inward');
  const [selectedDocId, setSelectedDocId] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Advance form
  const [advPartyId, setAdvPartyId] = useState('');
  const [advDir, setAdvDir] = useState<'inward' | 'outward'>('inward');
  const [advAmount, setAdvAmount] = useState('');
  const [advMethod, setAdvMethod] = useState('Bank Transfer');
  const [advRef, setAdvRef] = useState('');

  // Cheque printing state
  const [chequePayee, setChequePayee] = useState('');
  const [chequeAmount, setChequeAmount] = useState('25000');
  const [chequeDate, setChequeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [chequeAcPayee, setChequeAcPayee] = useState(true);
  const chequeFrameRef = useRef<HTMLIFrameElement>(null);

  const unpaidDocs = useMemo(() => {
    const wantDir = direction === 'inward' ? 'sale' : 'purchase';
    return documents.filter(
      (d) =>
        DOC_KIND_META[d.docKind].direction === wantDir &&
        d.status !== 'cancelled' &&
        d.status !== 'draft' &&
        d.total - d.paidAmount > 0.01,
    );
  }, [documents, direction]);

  const overdueOrDueSales = useMemo(
    () =>
      documents.filter(
        (d) =>
          DOC_KIND_META[d.docKind].direction === 'sale' &&
          d.status !== 'cancelled' &&
          d.status !== 'draft' &&
          d.total - d.paidAmount > 0.01,
      ),
    [documents],
  );

  const handleRecordPayment = () => {
    const doc = documents.find((d) => d.id === selectedDocId);
    const amt = Number(amount);
    if (!doc || !amt || amt <= 0) {
      toast({ title: 'Select Document & Amount', variant: 'destructive' });
      return;
    }
    const newPaid = Math.min(doc.total, doc.paidAmount + amt);
    const nextStatus = newPaid >= doc.total - 0.01 ? 'paid' : 'partial';
    onUpdateDocument({ ...doc, paidAmount: newPaid, status: nextStatus, updatedAt: Date.now() });

    const rec: Receipt = {
      id: crypto.randomUUID(),
      invoiceId: doc.docNumber,
      amount: amt,
      date: new Date(`${payDate}T12:00:00`).getTime(),
      paymentMethod,
      createdAt: Date.now(),
    };
    setReceipts([...receipts, rec]);
    onLogActivity('Create', doc.docNumber, `Recorded ${direction} payment of ${formatINR(amt)} via ${paymentMethod}`);
    setSelectedDocId('');
    setAmount('');
    toast({ title: 'Payment Recorded', description: `${formatINR(amt)} applied to ${doc.docNumber}` });
  };

  const handleAddAdvance = () => {
    const party = clients.find((c) => c.id === advPartyId);
    const amt = Number(advAmount);
    if (!party || !amt || amt <= 0) {
      toast({ title: 'Party & Amount Required', variant: 'destructive' });
      return;
    }
    onSaveAdvance({
      id: crypto.randomUUID(),
      partyId: party.id,
      partyName: party.name,
      direction: advDir,
      amount: amt,
      adjustedAmount: 0,
      date: Date.now(),
      paymentMethod: advMethod,
      referenceNo: advRef,
      createdAt: Date.now(),
    });
    onLogActivity('Create', party.name, `Recorded ${advDir} advance of ${formatINR(amt)}`);
    setAdvAmount('');
    setAdvRef('');
    toast({ title: 'Advance Saved', description: `${formatINR(amt)} recorded for ${party.name}` });
  };

  const handleAdjustAdvance = (adv: AdvancePayment) => {
    const available = adv.amount - adv.adjustedAmount;
    if (available <= 0) return;
    const targetDir = adv.direction === 'inward' ? 'sale' : 'purchase';
    const matchDoc = documents.find(
      (d) =>
        (d.partyId === adv.partyId || d.partyName === adv.partyName) &&
        DOC_KIND_META[d.docKind].direction === targetDir &&
        d.total - d.paidAmount > 0.01,
    );
    if (!matchDoc) {
      toast({ title: 'No Open Invoice Found', description: `No unpaid ${targetDir} bill found for ${adv.partyName}.`, variant: 'destructive' });
      return;
    }
    const due = matchDoc.total - matchDoc.paidAmount;
    const apply = Math.min(available, due);
    const newPaid = matchDoc.paidAmount + apply;
    onUpdateDocument({
      ...matchDoc,
      paidAmount: newPaid,
      status: newPaid >= matchDoc.total - 0.01 ? 'paid' : 'partial',
      updatedAt: Date.now(),
    });
    onSaveAdvance({ ...adv, adjustedAmount: adv.adjustedAmount + apply });
    toast({ title: 'Advance Adjusted', description: `Applied ${formatINR(apply)} to ${matchDoc.docNumber}` });
  };

  const chequeHtml = useMemo(() => {
    const amt = Number(chequeAmount) || 0;
    const [yyyy, mm, dd] = chequeDate.split('-');
    const formattedDate = `${dd}${mm}${yyyy}`;
    const words = numberToIndianWords(amt);
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      body{margin:0;padding:16px;font-family:'IBM Plex Sans',sans-serif;background:#fff}
      .cheque{position:relative;width:203mm;height:92mm;border:1.5px solid #0f172a;padding:14px 20px;background:linear-gradient(135deg,#f8fafc,#eef2ff);box-sizing:border-box}
      .ac-payee{position:absolute;top:14px;left:18px;border-top:2px solid #0f172a;border-bottom:2px solid #0f172a;padding:2px 8px;font-size:10px;font-weight:700;transform:rotate(-12deg)}
      .date-boxes{position:absolute;top:16px;right:20px;display:flex;gap:3px}
      .dbox{width:20px;height:24px;border:1px solid #334155;display:grid;place-items:center;font-family:monospace;font-weight:700;font-size:13px;background:#fff}
      .payee{margin-top:46px;font-size:15px;font-weight:700;border-bottom:1px solid #64748b;padding-bottom:4px}
      .words-row{margin-top:14px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px}
      .words{flex:1;font-size:13px;font-weight:600;border-bottom:1px solid #64748b;padding-bottom:4px}
      .amt-box{width:170px;border:1.5px solid #0f172a;padding:6px 10px;background:#fff;font-family:monospace;font-size:16px;font-weight:800;text-align:right}
      .sig{position:absolute;bottom:14px;right:24px;text-align:center;font-size:11px;font-weight:700}
      @media print{body{padding:0}.cheque{border:none;background:#fff}}
    </style></head><body>
      <div class="cheque">
        ${chequeAcPayee ? '<div class="ac-payee">A/C PAYEE ONLY</div>' : ''}
        <div class="date-boxes">${formattedDate.split('').map((c) => `<div class="dbox">${c}</div>`).join('')}</div>
        <div class="payee">Pay: ${chequePayee || '________________________________________'}</div>
        <div class="words-row">
          <div class="words">Rupees: ${words}</div>
          <div class="amt-box">₹ ${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} /-</div>
        </div>
        <div style="margin-top:16px;font-size:11px;color:#475569">${businessProfile.bankName || 'Bank Account'} · A/C: ${businessProfile.bankAccountNumber || 'XXXXXXXXXX'}</div>
        <div class="sig">For ${businessProfile.companyName || 'Authorized Signatory'}</div>
      </div>
    </body></html>`;
  }, [chequePayee, chequeAmount, chequeDate, chequeAcPayee, businessProfile]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-headline text-2xl font-semibold flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-primary" /> Payments, Advances, Reminders &amp; Cheque Printing
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Track inward receipts, vendor payouts, unadjusted advances, automated reminders &amp; CTS-2010 cheques.
        </p>
      </div>

      <Tabs defaultValue="record" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="record">Inward / Outward Payments</TabsTrigger>
          <TabsTrigger value="advances">Advance Payments ({advances.length})</TabsTrigger>
          <TabsTrigger value="reminders">Payment Reminders ({overdueOrDueSales.length})</TabsTrigger>
          <TabsTrigger value="cheque">Cheque Printing</TabsTrigger>
        </TabsList>

        <TabsContent value="record" className="space-y-4">
          {canAdd && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Record Payment Receipt / Vendor Payout</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={direction === 'inward' ? 'default' : 'outline'}
                    onClick={() => { setDirection('inward'); setSelectedDocId(''); }}
                  >
                    <ArrowDownLeft className="h-4 w-4 mr-1.5" /> Inward Payment (Customer)
                  </Button>
                  <Button
                    type="button"
                    variant={direction === 'outward' ? 'default' : 'outline'}
                    onClick={() => { setDirection('outward'); setSelectedDocId(''); }}
                  >
                    <ArrowUpRight className="h-4 w-4 mr-1.5" /> Outward Payment (Vendor)
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                  <div className="sm:col-span-2 space-y-1">
                    <Label className="text-xs">Select Unpaid Document</Label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={selectedDocId}
                      onChange={(e) => {
                        setSelectedDocId(e.target.value);
                        const d = documents.find((x) => x.id === e.target.value);
                        if (d) setAmount(String(Math.max(0, d.total - d.paidAmount).toFixed(2)));
                      }}
                    >
                      <option value="">-- Select Invoice / Bill --</option>
                      {unpaidDocs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.docNumber} · {d.partyName} (Due: {formatINR(d.total - d.paidAmount, d.currency)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Amount (₹)</Label>
                    <Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Method</Label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    >
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                      <option value="Cash">Cash</option>
                      <option value="Cheque">Cheque</option>
                      <option value="TDS">TDS Deduction</option>
                      <option value="Bad Debts / Kasar">Bad Debts / Kasar</option>
                      <option value="Currency Exchange Diff">Currency Exchange Loss / Gain</option>
                      <option value="PhonePe / Card">PhonePe / Card</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs">Payment Date:</Label>
                    <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} className="w-40 h-9" />
                  </div>
                  <Button onClick={handleRecordPayment}>
                    <CheckCircle2 className="h-4 w-4 mr-1.5" /> Save Payment
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment History ({receipts.length})</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Document / Ref</th>
                    <th className="p-3 text-left">Mode</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {receipts.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No payment receipts recorded yet.</td></tr>
                  ) : (
                    receipts.map((r) => (
                      <tr key={r.id}>
                        <td className="p-3">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                        <td className="p-3 font-mono font-semibold">{r.invoiceId}</td>
                        <td className="p-3"><Badge variant="outline">{r.paymentMethod}</Badge></td>
                        <td className="p-3 text-right font-mono font-bold text-credit">{formatINR(r.amount)}</td>
                        <td className="p-3 text-right">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => setReceipts(receipts.filter((x) => x.id !== r.id))}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advances" className="space-y-4">
          {canAdd && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Record Advance Payment</CardTitle>
                <CardDescription>Track customer/vendor advances and adjust against future invoices</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                <div className="space-y-1">
                  <Label className="text-xs">Direction</Label>
                  <select className="flex h-10 w-full rounded-md border bg-background px-2 text-sm" value={advDir} onChange={(e) => setAdvDir(e.target.value as any)}>
                    <option value="inward">From Customer</option>
                    <option value="outward">To Vendor</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Party</Label>
                  <select className="flex h-10 w-full rounded-md border bg-background px-2 text-sm" value={advPartyId} onChange={(e) => setAdvPartyId(e.target.value)}>
                    <option value="">-- Select Party --</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Amount (₹)</Label>
                  <Input type="number" value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Ref / Mode</Label>
                  <Input value={advRef} onChange={(e) => setAdvRef(e.target.value)} placeholder="UTR / Chq #" />
                </div>
                <Button onClick={handleAddAdvance}><Plus className="h-4 w-4 mr-1" /> Save Advance</Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Party</th>
                    <th className="p-3 text-left">Type</th>
                    <th className="p-3 text-right">Advance</th>
                    <th className="p-3 text-right">Adjusted</th>
                    <th className="p-3 text-right">Unadjusted</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {advances.map((a) => {
                    const rem = a.amount - a.adjustedAmount;
                    return (
                      <tr key={a.id}>
                        <td className="p-3 font-medium">{a.partyName}</td>
                        <td className="p-3 capitalize">{a.direction}</td>
                        <td className="p-3 text-right font-mono">{formatINR(a.amount)}</td>
                        <td className="p-3 text-right font-mono text-muted-foreground">{formatINR(a.adjustedAmount)}</td>
                        <td className="p-3 text-right font-mono font-bold text-primary">{formatINR(rem)}</td>
                        <td className="p-3 text-right flex justify-end gap-2">
                          {rem > 0 && (
                            <Button size="sm" variant="outline" onClick={() => handleAdjustAdvance(a)}>
                              Adjust to Invoice
                            </Button>
                          )}
                          <Button size="icon" variant="ghost" className="text-destructive" onClick={() => onDeleteAdvance(a.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reminders">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-warning" /> Pending &amp; Overdue Receivables
              </CardTitle>
              <CardDescription>Send 1-click payment reminders via WhatsApp or Email with UPI payment details</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Invoice #</th>
                    <th className="p-3 text-left">Customer</th>
                    <th className="p-3 text-left">Due Date</th>
                    <th className="p-3 text-right">Pending Due</th>
                    <th className="p-3 text-right">Send Reminder</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {overdueOrDueSales.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">All customer invoices are settled!</td></tr>
                  ) : (
                    overdueOrDueSales.map((doc) => {
                      const due = doc.total - doc.paidAmount;
                      const dueStr = doc.dueDate ? new Date(doc.dueDate).toLocaleDateString('en-IN') : 'On Receipt';
                      const msg = suiteSettings.reminderTemplate
                        .replace('{party}', doc.partyName)
                        .replace('{docNo}', doc.docNumber)
                        .replace('{amount}', formatINR(due, doc.currency))
                        .replace('{dueDate}', dueStr)
                        .replace('{upiId}', suiteSettings.upiId || 'our bank account');
                      return (
                        <tr key={doc.id}>
                          <td className="p-3 font-mono font-semibold">{doc.docNumber}</td>
                          <td className="p-3">{doc.partyName}</td>
                          <td className="p-3 text-muted-foreground">{dueStr}</td>
                          <td className="p-3 text-right font-mono font-bold text-debit">{formatINR(due, doc.currency)}</td>
                          <td className="p-3 text-right flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const ph = (doc.partyPhone || '').replace(/\D/g, '');
                                window.open(
                                  ph ? `https://wa.me/${ph.length === 10 ? '91' + ph : ph}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`,
                                  '_blank',
                                  'noopener,noreferrer',
                                );
                              }}
                            >
                              <MessageSquare className="h-3.5 w-3.5 mr-1 text-credit" /> WhatsApp
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                window.location.href = `mailto:${doc.partyEmail || ''}?subject=${encodeURIComponent(`Payment Reminder: ${doc.docNumber}`)}&body=${encodeURIComponent(msg)}`;
                              }}
                            >
                              <Mail className="h-3.5 w-3.5 mr-1" /> Email
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cheque">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">CTS-2010 Cheque Designer</CardTitle>
                <CardDescription>Print neatly aligned bank cheques with amount in words</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Payee Name *</Label>
                  <Input value={chequePayee} onChange={(e) => setChequePayee(e.target.value)} placeholder="e.g. Reliance Jio Infocomm" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Amount (₹)</Label>
                  <Input type="number" step="0.01" value={chequeAmount} onChange={(e) => setChequeAmount(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Cheque Date</Label>
                  <Input type="date" value={chequeDate} onChange={(e) => setChequeDate(e.target.value)} />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
                  <input type="checkbox" checked={chequeAcPayee} onChange={(e) => setChequeAcPayee(e.target.checked)} />
                  Stamp &ldquo;A/C PAYEE ONLY&rdquo; crossing
                </label>
                <Button
                  className="w-full"
                  onClick={() => {
                    chequeFrameRef.current?.contentWindow?.print();
                    onLogActivity('Print', chequePayee || 'Cheque', `Printed cheque for ${formatINR(Number(chequeAmount) || 0)}`);
                  }}
                >
                  <Printer className="h-4 w-4 mr-2" /> Print Cheque
                </Button>
              </CardContent>
            </Card>
            <Card className="lg:col-span-2 overflow-hidden">
              <CardContent className="p-0 h-[360px]">
                <iframe ref={chequeFrameRef} srcDoc={chequeHtml} title="Cheque Preview" className="w-full h-full bg-white" />
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
