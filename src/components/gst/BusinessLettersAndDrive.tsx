import React, { useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileText, FolderOpen, Upload, Trash2, Download, Printer, Plus, TrendingUp } from 'lucide-react';
import type { GoDriveFile, IncomeEntry } from '@/lib/gst-suite-types';
import type { BusinessProfile } from '@/lib/types';
import { formatINR } from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';

interface Props {
  goDriveFiles: GoDriveFile[];
  onAddDriveFile: (file: GoDriveFile) => void;
  onDeleteDriveFile: (id: string) => void;
  incomes: IncomeEntry[];
  onAddIncome: (inc: IncomeEntry) => void;
  onDeleteIncome: (id: string) => void;
  businessProfile: BusinessProfile;
}

const LETTER_TEMPLATES: { id: string; title: string; subject: string; body: string }[] = [
  {
    id: 'bank_open',
    title: 'Current Bank Account Opening Request',
    subject: 'Request for Opening Current Account in the Name of Business',
    body: `To,\nThe Branch Manager,\n[Bank Name & Branch]\n\nSubject: Request for Opening Business Current Account\n\nDear Sir/Madam,\n\nWe wish to open a Current Account in the name of our enterprise. Kindly find enclosed our GST Registration Certificate, PAN Card, and KYC documents for verification.\n\nThanking you,\nYours faithfully,`,
  },
  {
    id: 'payment_reminder',
    title: 'Formal Overdue Payment Reminder',
    subject: 'Gentle Reminder: Settlement of Overdue Invoices',
    body: `To,\nThe Accounts Payable Team,\n[Customer Name]\n\nSubject: Overdue Invoice Payment Reminder\n\nDear Sir/Madam,\n\nThis is a polite reminder regarding the pending payment against our supplied goods/services. Kindly arrange for the remittance at the earliest and share the UTR/transaction reference.\n\nWarm regards,`,
  },
  {
    id: 'gst_update',
    title: 'GSTIN Update & Confirmation Letter',
    subject: 'Submission of GSTIN & Billing Details for Vendor Registration',
    body: `To,\nWhomsoever It May Concern,\n\nSubject: GST Registration & Bank Mandate Details\n\nDear Sir/Madam,\n\nPlease update our GSTIN, registered office address, and bank account details in your vendor/customer master for all future tax invoices and e-Way bills.\n\nSincerely,`,
  },
  {
    id: 'noc',
    title: 'No Objection Certificate (NOC)',
    subject: 'No Objection Certificate for Business Operations',
    body: `TO WHOMSOEVER IT MAY CONCERN\n\nThis is to certify that we have no objection to [Recipient Name / Entity] utilizing the stated premises / authorization for official GST and commercial registration purposes.\n\nIssued in good faith.`,
  },
];

export function BusinessLettersAndDrive({
  goDriveFiles,
  onAddDriveFile,
  onDeleteDriveFile,
  incomes,
  onAddIncome,
  onDeleteIncome,
  businessProfile,
}: Props) {
  const [letterTplId, setLetterTplId] = useState(LETTER_TEMPLATES[0].id);
  const [letterSubject, setLetterSubject] = useState(LETTER_TEMPLATES[0].subject);
  const [letterBody, setLetterBody] = useState(LETTER_TEMPLATES[0].body);
  const letterRef = useRef<HTMLIFrameElement>(null);

  const [incSource, setIncSource] = useState('');
  const [incCategory, setIncCategory] = useState('Other Income');
  const [incAmount, setIncAmount] = useState('');
  const [incMethod, setIncMethod] = useState('Bank Transfer');

  const [driveLabel, setDriveLabel] = useState('');
  const [driveType, setDriveType] = useState<GoDriveFile['linkedType']>('invoice');

  const letterHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:'IBM Plex Sans',sans-serif;padding:36px;color:#0f172a;line-height:1.6}
    .head{border-bottom:2px solid #049669;padding-bottom:14px;margin-bottom:24px}
    .comp{font-size:20px;font-weight:800;color:#049669}
    .meta{font-size:12px;color:#475569;margin-top:4px}
    .subj{font-weight:700;margin:18px 0;font-size:14px}
    .body{white-space:pre-line;font-size:13px}
    .sig{margin-top:48px;font-weight:700;font-size:13px}
  </style></head><body>
    <div class="head">
      <div class="comp">${businessProfile.companyName || 'RupeeLedger Enterprise'}</div>
      <div class="meta">${businessProfile.address || ''} ${businessProfile.gstin ? `· GSTIN: ${businessProfile.gstin}` : ''} ${businessProfile.phone ? `· Ph: ${businessProfile.phone}` : ''}</div>
    </div>
    <div style="text-align:right;font-size:12px;color:#475569">Date: ${new Date().toLocaleDateString('en-IN')}</div>
    <div class="subj">${letterSubject}</div>
    <div class="body">${letterBody}</div>
    <div class="sig">For ${businessProfile.companyName || 'Authorized Signatory'}<br><span style="font-weight:400;font-size:11px;color:#64748b">Authorized Signatory</span></div>
  </body></html>`;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast({ title: 'File Too Large', description: 'Keep Go Drive attachments under 4 MB.', variant: 'destructive' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onAddDriveFile({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: String(reader.result || ''),
        linkedType: driveType,
        linkedLabel: driveLabel || 'General Document',
        uploadedAt: Date.now(),
      });
      setDriveLabel('');
      toast({ title: 'Uploaded to Go Drive', description: file.name });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-headline text-2xl font-semibold">Business Letters, Go Drive &amp; Other Income</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Draft official business letters on letterhead, attach documents in Go Drive, and record non-invoice income.
        </p>
      </div>

      <Tabs defaultValue="letters" className="space-y-4">
        <TabsList>
          <TabsTrigger value="letters"><FileText className="h-4 w-4 mr-1.5" /> Business Letters</TabsTrigger>
          <TabsTrigger value="drive"><FolderOpen className="h-4 w-4 mr-1.5" /> Go Drive ({goDriveFiles.length})</TabsTrigger>
          <TabsTrigger value="income"><TrendingUp className="h-4 w-4 mr-1.5" /> Other Income ({incomes.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="letters">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Letter Composer</CardTitle>
                <CardDescription>Choose a template, customize text, and print on your company letterhead</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Letter Template</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={letterTplId}
                    onChange={(e) => {
                      const t = LETTER_TEMPLATES.find((x) => x.id === e.target.value);
                      if (t) {
                        setLetterTplId(t.id);
                        setLetterSubject(t.subject);
                        setLetterBody(t.body);
                      }
                    }}
                  >
                    {LETTER_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Subject</Label>
                  <Input value={letterSubject} onChange={(e) => setLetterSubject(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Letter Body</Label>
                  <textarea
                    className="w-full rounded-md border border-input bg-background p-3 text-xs min-h-[220px]"
                    value={letterBody}
                    onChange={(e) => setLetterBody(e.target.value)}
                  />
                </div>
                <Button onClick={() => letterRef.current?.contentWindow?.print()} className="w-full">
                  <Printer className="h-4 w-4 mr-2" /> Print Business Letter
                </Button>
              </CardContent>
            </Card>
            <Card className="overflow-hidden">
              <CardContent className="p-0 h-[480px]">
                <iframe ref={letterRef} srcDoc={letterHtml} title="Business Letter Preview" className="w-full h-full bg-white" />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="drive" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Go Drive — Document Vault</CardTitle>
              <CardDescription>Attach PO copies, transport bilties, GST certificates &amp; receipts to invoices or parties</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div className="space-y-1">
                <Label className="text-xs">Link Category</Label>
                <select
                  className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
                  value={driveType}
                  onChange={(e) => setDriveType(e.target.value as any)}
                >
                  <option value="invoice">Invoice / Challan</option>
                  <option value="expense">Expense / Purchase Bill</option>
                  <option value="customer">Customer / Vendor KYC</option>
                  <option value="general">General Document</option>
                </select>
              </div>
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs">Reference Label (e.g. INV-001 or Vendor Name)</Label>
                <Input value={driveLabel} onChange={(e) => setDriveLabel(e.target.value)} placeholder="INV-2026-0001 / GST Certificate" />
              </div>
              <label className="inline-flex items-center justify-center h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium cursor-pointer hover:bg-primary/90">
                <Upload className="h-4 w-4 mr-2" /> Upload File
                <input type="file" className="hidden" onChange={handleFileUpload} />
              </label>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {goDriveFiles.length === 0 ? (
              <Card className="col-span-full"><CardContent className="py-12 text-center text-sm text-muted-foreground">No files stored in Go Drive yet.</CardContent></Card>
            ) : (
              goDriveFiles.map((f) => (
                <Card key={f.id}>
                  <CardContent className="pt-5 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{f.name}</p>
                        <p className="text-xs text-muted-foreground">{f.linkedLabel} · {(f.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <Badge variant="outline" className="capitalize shrink-0">{f.linkedType}</Badge>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <a
                        href={f.dataUrl}
                        download={f.name}
                        className="inline-flex items-center px-2.5 py-1.5 rounded border text-xs font-medium hover:bg-muted"
                      >
                        <Download className="h-3.5 w-3.5 mr-1" /> Download
                      </a>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onDeleteDriveFile(f.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="income" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Record Daily / Other Income</CardTitle>
              <CardDescription>Track interest, commission, rental, scrap sales, or miscellaneous business income</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs">Income Source / Description *</Label>
                <Input value={incSource} onChange={(e) => setIncSource(e.target.value)} placeholder="e.g. Consulting Retainer / Interest" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Category</Label>
                <Input value={incCategory} onChange={(e) => setIncCategory(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Amount (₹) *</Label>
                <Input type="number" value={incAmount} onChange={(e) => setIncAmount(e.target.value)} />
              </div>
              <Button
                onClick={() => {
                  const amt = Number(incAmount);
                  if (!incSource.trim() || !amt) return;
                  onAddIncome({
                    id: crypto.randomUUID(),
                    source: incSource.trim(),
                    category: incCategory.trim() || 'Other Income',
                    amount: amt,
                    date: Date.now(),
                    paymentMethod: incMethod,
                    createdAt: Date.now(),
                  });
                  setIncSource('');
                  setIncAmount('');
                  toast({ title: 'Income Recorded', description: formatINR(amt) });
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Income
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Source</th>
                    <th className="p-3 text-left">Category</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {incomes.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No other income entries recorded yet.</td></tr>
                  ) : (
                    incomes.map((inc) => (
                      <tr key={inc.id}>
                        <td className="p-3">{new Date(inc.date).toLocaleDateString('en-IN')}</td>
                        <td className="p-3 font-medium">{inc.source}</td>
                        <td className="p-3"><Badge variant="outline">{inc.category}</Badge></td>
                        <td className="p-3 text-right font-mono font-bold text-credit">{formatINR(inc.amount)}</td>
                        <td className="p-3 text-right">
                          <Button size="icon" variant="ghost" className="text-destructive" onClick={() => onDeleteIncome(inc.id)}>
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
      </Tabs>
    </div>
  );
}
