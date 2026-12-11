import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Award, Coins, Lock, QrCode, MessageCircle, Building2, HardDrive, FileSignature,
  Download, History, Mail, CreditCard, Sliders, PackageCheck, FileText, Printer,
  Landmark, Layers, ScrollText, Truck, Languages, MailCheck, BellRing, Paintbrush, Users, Save, CheckCircle2, ShieldCheck
} from 'lucide-react';
import type {
  ActivityLogEntry,
  BusinessDocument,
  DispatchAddress,
  GoDriveFile,
  GoGstFullConfig,
  LoginLogEntry,
  StaffAccount,
  SuiteSettings,
} from '@/lib/gst-suite-types';
import type { BusinessProfile, Client, Expense, InventoryItem, Invoice, Subscription, UserProfile } from '@/lib/types';
import { createDefaultGoGstConfig } from '@/lib/gst-suite-store';
import { INDIAN_STATE_CODES, downloadTextFile, exportTallyXML, lookupGstinPortal, validateGSTIN } from '@/lib/gst-tools';
import { GoGstAppSettingsPanels, type AppSettingTabId } from './GoGstAppSettingsPanels';
import { TeamAndAuditWorkspace } from './TeamAndAuditWorkspace';
import { BusinessLettersAndDrive } from './BusinessLettersAndDrive';
import { toast } from '@/hooks/use-toast';

export type GoGstSettingSection =
  | 'membership'
  | 'credits'
  | 'login_security'
  | 'eway_einvoice'
  | 'whatsapp_options'
  | 'business_profile'
  | 'go_drive'
  | 'digital_sign'
  | 'export_data'
  | 'activity_log'
  | 'email_options'
  | 'payment_gateway'
  | AppSettingTabId
  | 'staff_account';

interface Props {
  initialSection?: GoGstSettingSection;
  businessProfile: BusinessProfile;
  setBusinessProfile: (p: BusinessProfile) => void;
  subscription: Subscription;
  user: UserProfile | null;
  suiteSettings: SuiteSettings;
  onUpdateSuiteSettings: (s: SuiteSettings) => void;
  staffAccounts: StaffAccount[];
  onSaveStaff: (s: StaffAccount) => void;
  onDeleteStaff: (id: string) => void;
  activityLogs: ActivityLogEntry[];
  loginLogs: LoginLogEntry[];
  goDriveFiles: GoDriveFile[];
  onAddDriveFile: (f: GoDriveFile) => void;
  onDeleteDriveFile: (id: string) => void;
  documents: BusinessDocument[];
  clients: Client[];
  inventory: InventoryItem[];
  invoices: Invoice[];
  expenses: Expense[];
  onLogActivity: (action: 'Create' | 'Edit' | 'Delete' | 'Export', target: string, details: string) => void;
  onOpenSecurityTab?: () => void;
}

const SETTINGS_MENU_GROUP_1: { id: GoGstSettingSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'membership', label: 'Membership', icon: Award },
  { id: 'credits', label: 'Credits', icon: Coins },
  { id: 'login_security', label: 'Login & Security', icon: Lock },
  { id: 'eway_einvoice', label: 'E-way Bill & E-Invoice', icon: QrCode },
  { id: 'whatsapp_options', label: 'WhatsApp Options', icon: MessageCircle },
  { id: 'business_profile', label: 'Business Profile', icon: Building2 },
  { id: 'go_drive', label: 'Go Drive', icon: HardDrive },
  { id: 'digital_sign', label: 'Digital Sign', icon: FileSignature },
  { id: 'export_data', label: 'Export Data', icon: Download },
  { id: 'activity_log', label: 'Activity Log', icon: History },
  { id: 'email_options', label: 'Email Options', icon: Mail },
  { id: 'payment_gateway', label: 'Payment Gateway', icon: CreditCard },
];

const SETTINGS_MENU_GROUP_2: { id: GoGstSettingSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'general_options', label: 'General Options', icon: Sliders },
  { id: 'product_stock_options', label: 'Product & Stock Options', icon: PackageCheck },
  { id: 'print_template', label: 'Print Template', icon: FileText },
  { id: 'print_options', label: 'Print Options', icon: Printer },
  { id: 'bank_details', label: 'Bank Details', icon: Landmark },
  { id: 'document_options', label: 'Document Options', icon: Layers },
  { id: 'terms_condition', label: 'Terms and Condition', icon: ScrollText },
  { id: 'shipping_envelope', label: 'Shipping & Envelope Options', icon: Truck },
  { id: 'translation_options', label: 'Translation Options', icon: Languages },
  { id: 'email_whatsapp_templates', label: 'Email & Whatsapp Templates', icon: MailCheck },
  { id: 'payment_reminder', label: 'Payment Reminder', icon: BellRing },
  { id: 'custom_header', label: 'Design Custom Header', icon: Paintbrush },
  { id: 'staff_account', label: 'Staff Account', icon: Users },
];

const EXPORT_ENTITIES = [
  'Customer / Vendor', 'Products', 'Stock', 'Sale Invoice', 'Purchase Invoice',
  'Delivery Challan', 'Quotation', 'Proforma Invoice', 'Purchase Order', 'Sale Order',
  'Job Work', 'Credit Note', 'Debit Note', 'Multi Currency Invoice', 'Service Request',
  'Daily Expenses', 'Other Income', 'Inward Payment', 'Outward Payment',
];

export function GoGstSettingsCenter({
  initialSection = 'membership',
  businessProfile,
  setBusinessProfile,
  subscription,
  user,
  suiteSettings,
  onUpdateSuiteSettings,
  staffAccounts,
  onSaveStaff,
  onDeleteStaff,
  activityLogs,
  loginLogs,
  goDriveFiles,
  onAddDriveFile,
  onDeleteDriveFile,
  documents,
  clients,
  inventory,
  expenses,
  onLogActivity,
}: Props) {
  const [section, setSection] = useState<GoGstSettingSection>(initialSection);
  const [membershipCycle, setMembershipCycle] = useState<'1y' | '3y'>('1y');
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [newDispatch, setNewDispatch] = useState<Partial<DispatchAddress>>({ country: 'India', state: '27-Maharashtra' });
  const [actSearch, setActSearch] = useState('');
  const [actType, setActType] = useState('ALL');

  const cfg: GoGstFullConfig = suiteSettings.goGstConfig || createDefaultGoGstConfig();
  const setCfg = (patch: Partial<GoGstFullConfig>) => {
    onUpdateSuiteSettings({
      ...suiteSettings,
      goGstConfig: { ...cfg, ...patch },
    });
  };

  const handleExportEntityCsv = (entity: string) => {
    let csv = '';
    if (entity === 'Customer / Vendor') {
      csv = ['Name,Type,GSTIN,Phone,Address', ...clients.map((c) => `"${c.name}","${c.type || 'client'}","${c.gstin}","${c.phone}","${c.address}"`)].join('\n');
    } else if (entity === 'Products' || entity === 'Stock') {
      csv = ['Name,HSN,Unit,Price,GST%,Stock', ...inventory.map((i) => `"${i.name}","${i.hsnCode}","${i.unit}",${i.basePrice},${i.taxRate},${i.currentStock}`)].join('\n');
    } else if (entity === 'Daily Expenses') {
      csv = ['Date,Vendor,GSTIN,Category,Amount,CGST,SGST,IGST', ...expenses.map((e) => `"${new Date(e.date).toLocaleDateString('en-IN')}","${e.vendorName}","${e.gstin}","${e.category}",${e.amount},${e.cgst},${e.sgst},${e.igst}`)].join('\n');
    } else {
      csv = ['DocNumber,Type,Date,Party,GSTIN,Subtotal,Tax,Total,Status', ...documents.map((d) => `"${d.docNumber}","${d.docKind}","${new Date(d.date).toLocaleDateString('en-IN')}","${d.partyName}","${d.partyGstin || ''}",${d.subtotal},${d.cgst + d.sgst + d.igst},${d.total},${d.status}`)].join('\n');
    }
    downloadTextFile(csv, `${entity.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, 'text/csv;charset=utf-8');
    onLogActivity('Export', entity, `Exported ${entity} CSV`);
  };

  const menuBtn = (item: { id: GoGstSettingSection; label: string; icon: React.ComponentType<{ className?: string }> }) => {
    const Icon = item.icon;
    const active = section === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setSection(item.id)}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left transition ${
          active ? 'bg-[#00A878] text-white font-semibold shadow-sm' : 'text-foreground/80 hover:bg-muted'
        }`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  const isAppSetting = SETTINGS_MENU_GROUP_2.some((i) => i.id === section && i.id !== 'staff_account');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left GoGSTBill Settings Menu (25 items in 2 groups) */}
      <aside className="lg:col-span-3 bg-card border rounded-2xl p-3 space-y-4 lg:sticky lg:top-28">
        <div>
          <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Settings</p>
          <div className="space-y-0.5">{SETTINGS_MENU_GROUP_1.map(menuBtn)}</div>
        </div>
        <div className="pt-2 border-t">
          <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Application Settings</p>
          <div className="space-y-0.5">{SETTINGS_MENU_GROUP_2.map(menuBtn)}</div>
        </div>
      </aside>

      {/* Right Content Area */}
      <div className="lg:col-span-9 space-y-5">
        {section === 'membership' && (
          <div className="space-y-5">
            <Card>
              <CardHeader><CardTitle className="text-base">Membership Details</CardTitle></CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-y text-xs uppercase text-muted-foreground">
                    <tr><th className="p-3 text-left">Membership Type</th><th className="p-3 text-left">Expires On</th><th className="p-3 text-left">Last Payment</th></tr>
                  </thead>
                  <tbody>
                    <tr><td className="p-3 font-semibold">{subscription.plan}</td><td className="p-3">{subscription.renewalDate || '--'}</td><td className="p-3">{subscription.price || '--'}</td></tr>
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center"><CardTitle>LIFETIME FREE</CardTitle><Badge variant="secondary">All Features Unlocked Locally</Badge></div>
                  <CardDescription>Simple Invoicing</CardDescription>
                </CardHeader>
                <CardContent className="text-xs space-y-1.5">
                  {['No ads, No Branding', 'Sales & Purchase Invoice', 'Customer & Product', 'Inventory', 'Payment Receipt', 'Mobile App', 'Phone & Email Support', 'Share on WhatsApp', 'Max 25 Items In Doc.', 'Max 3000 Doc. /Year'].map((f) => (
                    <div key={f} className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-[#00A878]" /> {f}</div>
                  ))}
                </CardContent>
              </Card>
              <Card className="border-[#00A878]">
                <CardHeader>
                  <CardTitle className="text-[#00A878]">PREMIUM</CardTitle>
                  <CardDescription>Invoicing, Reports, Email &amp; More</CardDescription>
                  <div className="flex gap-3 pt-2 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={membershipCycle === '1y'} onChange={() => setMembershipCycle('1y')} /> 1 Year (₹1,499 + 18% GST)</label>
                    <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={membershipCycle === '3y'} onChange={() => setMembershipCycle('3y')} /> 3 Year SAVE ₹998 (₹3,499)</label>
                  </div>
                </CardHeader>
                <CardContent className="text-xs grid grid-cols-2 gap-1.5">
                  {['E-Way Bill', 'E-Invoices (IRN)', 'Quotation & Proforma', 'Delivery Challan', 'Shipping Label', 'Cheque Printing', 'Service Request', 'Purchase & Sale Order', 'Credit / Debit Note', 'Activity Log', 'GSTR-1/2B/3B Reports', '10 Staff Accounts', 'Thermal Printing', 'Tally XML Export'].map((f) => (
                    <div key={f} className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#00A878] shrink-0" /> {f}</div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {section === 'credits' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Compliance &amp; SMS Credits Wallet</CardTitle>
              <CardDescription>Used for 1-Click E-Invoice, E-Way Bill, AI Purchase Import &amp; SMS</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Available Credits</p>
                  <p className="text-3xl font-mono font-extrabold text-[#00A878]">{cfg.creditsBalance}</p>
                </div>
                <Button onClick={() => setCfg({ creditsBalance: cfg.creditsBalance + 100 })} className="bg-[#00A878] hover:bg-[#059669] text-white">
                  + Top Up 100 Demo Credits
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {section === 'login_security' && (
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Login &amp; Security</CardTitle></CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1"><Label className="text-xs">Primary Phone</Label><Input value={user?.phone || 'Not set'} readOnly /></div>
                  <div className="space-y-1"><Label className="text-xs">Primary Email Address</Label><Input value={user?.email || 'Guest / Local'} readOnly /></div>
                </div>
                <label className="flex items-center gap-2 text-sm cursor-pointer pt-2">
                  <input type="checkbox" checked={cfg.trackLoginLocation} onChange={(e) => setCfg({ trackLoginLocation: e.target.checked })} className="h-4 w-4 accent-[#00A878]" />
                  Track location for account login
                </label>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Login Log ({loginLogs.length})</CardTitle></CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-b"><tr><th className="p-2.5 text-left">Staff / User</th><th className="p-2.5 text-left">Method</th><th className="p-2.5 text-left">Device</th><th className="p-2.5 text-left">Time</th><th className="p-2.5 text-left">Status</th></tr></thead>
                  <tbody className="divide-y">
                    {loginLogs.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">Current browser session active.</td></tr> : loginLogs.map((l) => (
                      <tr key={l.id}><td className="p-2.5 font-semibold">{l.actor}</td><td className="p-2.5">{l.method}</td><td className="p-2.5 truncate max-w-[200px]">{l.device}</td><td className="p-2.5">{new Date(l.timestamp).toLocaleString('en-IN')}</td><td className="p-2.5"><Badge>{l.status}</Badge></td></tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        )}

        {section === 'eway_einvoice' && (
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">E-way Bill &amp; E-Invoice GSP Details</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div><Label className="text-xs">GSP User ID</Label><Input value={cfg.ewayGspUserId} onChange={(e) => setCfg({ ewayGspUserId: e.target.value })} placeholder="Enter eway GSP User ID" /></div>
                  <div><Label className="text-xs">GSP Password</Label><Input type="password" value={cfg.ewayGspPassword} onChange={(e) => setCfg({ ewayGspPassword: e.target.value })} placeholder="Enter eway password" /></div>
                </div>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={cfg.eInvoiceEnabled} onChange={(e) => setCfg({ eInvoiceEnabled: e.target.checked })} className="h-4 w-4 accent-[#00A878]" />
                  Enable 1-Click E-Invoice (IRN &amp; QR)
                </label>
                <Button onClick={() => toast({ title: 'Saved', description: 'E-Way Bill & E-Invoice GSP settings updated.' })} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Update</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">GST Portal Auto-Search API (For 1-Click Party Auto-Fill)</CardTitle>
                <CardDescription>
                  Connect AppyFlow, GSTINCheck, Sandbox.co.in, or a custom JSON GSP endpoint to automatically fetch Legal Name, Trade Name &amp; Address when typing a 15-digit GSTIN.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">GSTIN Search Provider</Label>
                    <select
                      className="flex h-9 w-full rounded-md border bg-background px-2 mt-1"
                      value={cfg.gstLookupProvider || 'auto'}
                      onChange={(e) => setCfg({ gstLookupProvider: e.target.value as any })}
                    >
                      <option value="auto">Auto (Server Env / Any Configured Key)</option>
                      <option value="gstincheck">GSTINCheck (sheet.gstincheck.co.in)</option>
                      <option value="appyflow">AppyFlow (appyflow.in)</option>
                      <option value="sandbox">Sandbox.co.in GST Verification</option>
                      <option value="custom_api">Custom HTTPS GSP / JSON Endpoint</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs">API Key / key_secret</Label>
                    <Input
                      type="password"
                      value={cfg.gstLookupApiKey || ''}
                      onChange={(e) => setCfg({ gstLookupApiKey: e.target.value })}
                      placeholder="Paste provider API key"
                      className="mt-1"
                    />
                  </div>
                  {cfg.gstLookupProvider === 'sandbox' && (
                    <div>
                      <Label className="text-xs">Sandbox API Secret</Label>
                      <Input
                        type="password"
                        value={cfg.gstLookupApiSecret || ''}
                        onChange={(e) => setCfg({ gstLookupApiSecret: e.target.value })}
                        placeholder="x-api-secret"
                        className="mt-1"
                      />
                    </div>
                  )}
                  {cfg.gstLookupProvider === 'custom_api' && (
                    <div className="sm:col-span-2">
                      <Label className="text-xs">Custom Lookup Endpoint URL (use &#123;gstin&#125; placeholder)</Label>
                      <Input
                        value={cfg.gstLookupCustomUrl || ''}
                        onChange={(e) => setCfg({ gstLookupCustomUrl: e.target.value })}
                        placeholder="https://api.example.com/gstin/{gstin}"
                        className="mt-1 font-mono"
                      />
                    </div>
                  )}
                </div>
                <Button onClick={() => toast({ title: 'GST Portal API Key Saved', description: 'Live GSTIN lookup will use this provider in Add Customer / Vendor.' })} className="bg-[#00A878] hover:bg-[#059669] text-white">
                  <Save className="h-4 w-4 mr-2" /> Save GST API Key
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {section === 'whatsapp_options' && (
          <Card>
            <CardHeader><CardTitle className="text-base">WhatsApp Settings</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {([
                ['web', 'Send Via WhatsApp Web / App (Using Your Ph. Number)'],
                ['direct', 'Send Via Direct WhatsApp* (WASenderAPI Key)'],
                ['gogst', "Send Via System WhatsApp (Automated Gateway)"],
                ['meta_api', 'Send Via Business API (Using Your Meta WhatsApp Account)'],
              ] as const).map(([val, lbl]) => (
                <label key={val} className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${cfg.whatsappMode === val ? 'border-[#00A878] bg-emerald-50/40 dark:bg-emerald-950/20' : ''}`}>
                  <input type="radio" name="wa_mode" checked={cfg.whatsappMode === val} onChange={() => setCfg({ whatsappMode: val })} className="accent-[#00A878]" />
                  <span>{lbl}</span>
                </label>
              ))}
              <Button onClick={() => toast({ title: 'WhatsApp Settings Saved' })} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save</Button>
            </CardContent>
          </Card>
        )}

        {section === 'business_profile' && (
          <div className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div><CardTitle className="text-base">Organisation Detail</CardTitle><CardDescription>Printed on invoices, reports &amp; GST returns</CardDescription></div>
                <Button size="sm" variant="outline" onClick={() => setDispatchModalOpen(true)}>+ Add Dispatch From Address</Button>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="sm:col-span-2 lg:col-span-3 flex gap-2 items-end">
                  <div className="flex-1"><Label className="text-xs">GSTIN</Label><Input value={businessProfile.gstin} onChange={(e) => setBusinessProfile({ ...businessProfile, gstin: e.target.value.toUpperCase() })} placeholder="27AABCU9603R1ZM" className="font-mono uppercase" /></div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={async () => {
                      const check = validateGSTIN(businessProfile.gstin || '');
                      if (!check.valid) { toast({ title: 'Invalid GSTIN', description: check.error, variant: 'destructive' }); return; }
                      const portal = await lookupGstinPortal(check.gstin, {
                        provider: cfg.gstLookupProvider,
                        apiKey: cfg.gstLookupApiKey,
                        apiSecret: cfg.gstLookupApiSecret,
                        customUrl: cfg.gstLookupCustomUrl,
                      });
                      if ('found' in portal && portal.found) {
                        setBusinessProfile({
                          ...businessProfile,
                          gstin: portal.gstin,
                          companyName: portal.legalName || businessProfile.companyName,
                          address: portal.fullAddress || [portal.address1, portal.address2].filter(Boolean).join(', ') || businessProfile.address,
                        });
                        setCfg({
                          panNumber: portal.pan,
                          stateName: `${portal.stateCode}-${portal.stateName}`,
                          city: portal.city || cfg.city,
                          landmark: portal.landmark || cfg.landmark,
                          pincode: portal.pincode || cfg.pincode,
                        });
                        toast({ title: 'GST Portal Auto-Filled', description: `${portal.legalName || check.stateName} (${portal.status || 'Active'})` });
                      } else {
                        setCfg({ panNumber: check.pan, stateName: `${check.stateCode}-${check.stateName}` });
                        toast({ title: 'Auto-Filled State & PAN', description: `State: ${check.stateName}, PAN: ${check.pan}` });
                      }
                    }}
                  >
                    <ShieldCheck className="h-4 w-4 mr-1" /> Auto Fill
                  </Button>
                </div>
                <div><Label className="text-xs">Company Name *</Label><Input value={businessProfile.companyName} onChange={(e) => setBusinessProfile({ ...businessProfile, companyName: e.target.value })} /></div>
                <div><Label className="text-xs">Full Name</Label><Input value={cfg.businessFullName} onChange={(e) => setCfg({ businessFullName: e.target.value })} /></div>
                <div><Label className="text-xs">Display Phone *</Label><Input value={businessProfile.phone} onChange={(e) => setBusinessProfile({ ...businessProfile, phone: e.target.value })} /></div>
                <div><Label className="text-xs">Email Address</Label><Input value={cfg.businessEmail} onChange={(e) => setCfg({ businessEmail: e.target.value })} /></div>
                <div>
                  <Label className="text-xs">Company Type</Label>
                  <select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.companyType} onChange={(e) => setCfg({ companyType: e.target.value })}>
                    {['Proprietorship', 'Partnership', 'Hindu Undivided Family', 'Private Limited Company', 'Public Limited Company', 'Society/ Club/ Trust/ AOP', 'Limited Liability Partnership', 'Government Department', 'Others'].map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div><Label className="text-xs">PAN Number</Label><Input value={cfg.panNumber} onChange={(e) => setCfg({ panNumber: e.target.value.toUpperCase() })} className="font-mono uppercase" /></div>
                <div className="sm:col-span-2"><Label className="text-xs">Address *</Label><Input value={businessProfile.address} onChange={(e) => setBusinessProfile({ ...businessProfile, address: e.target.value })} /></div>
                <div><Label className="text-xs">Landmark</Label><Input value={cfg.landmark} onChange={(e) => setCfg({ landmark: e.target.value })} /></div>
                <div><Label className="text-xs">City</Label><Input value={cfg.city} onChange={(e) => setCfg({ city: e.target.value })} /></div>
                <div>
                  <Label className="text-xs">State</Label>
                  <select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.stateName} onChange={(e) => setCfg({ stateName: e.target.value })}>
                    <option value="">Select State</option>
                    {Object.entries(INDIAN_STATE_CODES).map(([code, nm]) => <option key={code} value={`${code}-${nm}`}>{code} - {nm}</option>)}
                  </select>
                </div>
                <div><Label className="text-xs">Pincode</Label><Input value={cfg.pincode} onChange={(e) => setCfg({ pincode: e.target.value })} /></div>
                <div><Label className="text-xs">LUT No.</Label><Input value={suiteSettings.defaultLutNumber || ''} onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, defaultLutNumber: e.target.value })} /></div>
                <div><Label className="text-xs">IEC No.</Label><Input value={cfg.iecNo} onChange={(e) => setCfg({ iecNo: e.target.value })} /></div>
                <div><Label className="text-xs">Website</Label><Input value={cfg.website} onChange={(e) => setCfg({ website: e.target.value })} /></div>
              </CardContent>
            </Card>
            {cfg.dispatchAddresses.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-sm">Dispatch From Addresses ({cfg.dispatchAddresses.length})</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {cfg.dispatchAddresses.map((da) => (
                    <div key={da.id} className="p-3 border rounded-lg">
                      <p className="font-bold">{da.companyName}</p>
                      <p className="text-muted-foreground">{da.addressLine1}, {da.city} - {da.pincode} ({da.state})</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {section === 'go_drive' && (
          <BusinessLettersAndDrive
            goDriveFiles={goDriveFiles}
            onAddDriveFile={onAddDriveFile}
            onDeleteDriveFile={onDeleteDriveFile}
            incomes={[]}
            onAddIncome={() => {}}
            onDeleteIncome={() => {}}
            businessProfile={businessProfile}
          />
        )}

        {section === 'digital_sign' && (
          <Card>
            <CardHeader><CardTitle className="text-base">Digital Signature (Beta)</CardTitle><CardDescription>Attach .pfx document signer certificate or visual signature stamp</CardDescription></CardHeader>
            <CardContent className="space-y-3 text-xs">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={cfg.digitalSignEnabled} onChange={(e) => setCfg({ digitalSignEnabled: e.target.checked })} className="h-4 w-4 accent-[#00A878]" />
                Enable Digital Signature on Invoices &amp; PDFs
              </label>
              <div>
                <Label className="text-xs">Upload .pfx Certificate File</Label>
                <Input type="file" accept=".pfx,.p12" onChange={(e) => { const f = e.target.files?.[0]; if (f) setCfg({ digitalSignFileName: f.name }); }} />
                {cfg.digitalSignFileName && <p className="text-emerald-700 mt-1 font-medium">Loaded: {cfg.digitalSignFileName}</p>}
              </div>
            </CardContent>
          </Card>
        )}

        {section === 'export_data' && (
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Export To Excel / CSV (All Modules)</CardTitle></CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/50 border-y"><tr><th className="p-2.5 text-left">Title</th><th className="p-2.5 text-right">Action</th></tr></thead>
                  <tbody className="divide-y">
                    {EXPORT_ENTITIES.map((ent) => (
                      <tr key={ent}>
                        <td className="p-2.5 font-medium">{ent}</td>
                        <td className="p-2.5 text-right"><Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleExportEntityCsv(ent)}>Export</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Export To Tally (XML)</CardTitle></CardHeader>
              <CardContent className="flex gap-3">
                <Button variant="outline" onClick={() => { downloadTextFile(exportTallyXML(documents, businessProfile.companyName), 'tally-vouchers.xml', 'application/xml'); onLogActivity('Export', 'Tally Vouchers XML', 'Exported vouchers'); }}>Export Vouchers XML</Button>
                <Button variant="outline" onClick={() => handleExportEntityCsv('Customer / Vendor')}>Export Masters CSV</Button>
              </CardContent>
            </Card>
          </div>
        )}

        {section === 'activity_log' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity Log ({activityLogs.length})</CardTitle>
              <div className="flex flex-wrap gap-2 pt-2">
                <Input placeholder="Search staff, target or description..." value={actSearch} onChange={(e) => setActSearch(e.target.value)} className="max-w-xs h-9 text-xs" />
                <select className="h-9 rounded-md border bg-background px-2 text-xs" value={actType} onChange={(e) => setActType(e.target.value)}>
                  <option value="ALL">All Actions</option>
                  {['Create', 'Edit', 'Delete', 'Convert', 'Print', 'Export', 'Compliance'].map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto max-h-[450px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-y sticky top-0"><tr><th className="p-2.5 text-left">Staff ID</th><th className="p-2.5 text-left">Action</th><th className="p-2.5 text-left">Ref No.</th><th className="p-2.5 text-left">Description</th><th className="p-2.5 text-left">Date</th></tr></thead>
                <tbody className="divide-y">
                  {activityLogs
                    .filter((l) => (actType === 'ALL' || l.action === actType) && (!actSearch || `${l.actor} ${l.target} ${l.details}`.toLowerCase().includes(actSearch.toLowerCase())))
                    .map((l) => (
                      <tr key={l.id}><td className="p-2.5 font-semibold">{l.actor}</td><td className="p-2.5"><Badge variant="outline">{l.action}</Badge></td><td className="p-2.5 font-mono">{l.target}</td><td className="p-2.5">{l.details}</td><td className="p-2.5">{new Date(l.timestamp).toLocaleString('en-IN')}</td></tr>
                    ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        {section === 'email_options' && (
          <Card>
            <CardHeader><CardTitle className="text-base">Email Options (SMTP / BCC / CC)</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-xs">
              <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={cfg.smtpEnabled} onChange={(e) => setCfg({ smtpEnabled: e.target.checked })} className="h-4 w-4 accent-[#00A878]" /> Send Email via Custom SMTP</label>
              {cfg.smtpEnabled && (
                <div className="grid grid-cols-3 gap-2">
                  <Input placeholder="SMTP Host" value={cfg.smtpHost} onChange={(e) => setCfg({ smtpHost: e.target.value })} />
                  <Input placeholder="Port (587)" value={cfg.smtpPort} onChange={(e) => setCfg({ smtpPort: e.target.value })} />
                  <Input placeholder="SMTP Username" value={cfg.smtpUser} onChange={(e) => setCfg({ smtpUser: e.target.value })} />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3 border rounded-lg space-y-1.5">
                  <label className="flex items-center justify-between font-semibold"><span>Auto BCC on Manual Emails</span><input type="checkbox" checked={cfg.bccEnabled} onChange={(e) => setCfg({ bccEnabled: e.target.checked })} /></label>
                  <Input placeholder="bcc@company.in" value={cfg.bccEmail} onChange={(e) => setCfg({ bccEmail: e.target.value })} />
                </div>
                <div className="p-3 border rounded-lg space-y-1.5">
                  <label className="flex items-center justify-between font-semibold"><span>Auto CC on Manual Emails</span><input type="checkbox" checked={cfg.ccEnabled} onChange={(e) => setCfg({ ccEnabled: e.target.checked })} /></label>
                  <Input placeholder="cc@company.in" value={cfg.ccEmail} onChange={(e) => setCfg({ ccEmail: e.target.value })} />
                </div>
              </div>
              <Button onClick={() => toast({ title: 'Email Options Saved' })} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save</Button>
            </CardContent>
          </Card>
        )}

        {section === 'payment_gateway' && (
          <Card>
            <CardHeader><CardTitle className="text-base">Payment Gateway — PhonePe EDC &amp; Dynamic QR (Beta)</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-xs">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={cfg.phonePeEnabled} onChange={(e) => setCfg({ phonePeEnabled: e.target.checked })} className="h-4 w-4 accent-[#00A878]" />
                Enable PhonePe EDC &amp; Dynamic QR on Invoices
              </label>
              <div><Label className="text-xs">PhonePe Merchant ID</Label><Input value={cfg.phonePeMerchantId} onChange={(e) => setCfg({ phonePeMerchantId: e.target.value })} placeholder="M22XXXXXXXX" /></div>
              <Button onClick={() => toast({ title: 'Payment Gateway Saved' })} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save</Button>
            </CardContent>
          </Card>
        )}

        {isAppSetting && (
          <GoGstAppSettingsPanels
            activeTab={section as AppSettingTabId}
            cfg={cfg}
            setCfg={setCfg}
            suiteSettings={suiteSettings}
            onUpdateSuiteSettings={onUpdateSuiteSettings}
            businessProfile={businessProfile}
            setBusinessProfile={setBusinessProfile}
          />
        )}

        {section === 'staff_account' && (
          <TeamAndAuditWorkspace
            staffAccounts={staffAccounts}
            onSaveStaff={onSaveStaff}
            onDeleteStaff={onDeleteStaff}
            activityLogs={activityLogs}
            loginLogs={loginLogs}
            suiteSettings={suiteSettings}
            onUpdateSuiteSettings={onUpdateSuiteSettings}
            onLogActivity={(a, t, d) => onLogActivity(a, t, d)}
          />
        )}
      </div>

      {/* Add Dispatch From Address Modal */}
      <Dialog open={dispatchModalOpen} onOpenChange={setDispatchModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add Dispatch From Address</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="col-span-2"><Label className="text-xs">Company Name *</Label><Input value={newDispatch.companyName || ''} onChange={(e) => setNewDispatch({ ...newDispatch, companyName: e.target.value })} /></div>
            <div><Label className="text-xs">GSTIN</Label><Input value={newDispatch.gstin || ''} onChange={(e) => setNewDispatch({ ...newDispatch, gstin: e.target.value.toUpperCase() })} /></div>
            <div><Label className="text-xs">Phone</Label><Input value={newDispatch.phone || ''} onChange={(e) => setNewDispatch({ ...newDispatch, phone: e.target.value })} /></div>
            <div className="col-span-2"><Label className="text-xs">Address Line 1 *</Label><Input value={newDispatch.addressLine1 || ''} onChange={(e) => setNewDispatch({ ...newDispatch, addressLine1: e.target.value })} /></div>
            <div><Label className="text-xs">City *</Label><Input value={newDispatch.city || ''} onChange={(e) => setNewDispatch({ ...newDispatch, city: e.target.value })} /></div>
            <div><Label className="text-xs">Pincode *</Label><Input value={newDispatch.pincode || ''} onChange={(e) => setNewDispatch({ ...newDispatch, pincode: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDispatchModalOpen(false)}>Close</Button>
            <Button
              onClick={() => {
                if (!newDispatch.companyName || !newDispatch.addressLine1) return;
                const addr: DispatchAddress = {
                  id: crypto.randomUUID(),
                  gstin: newDispatch.gstin || '',
                  companyName: newDispatch.companyName,
                  contactName: newDispatch.contactName || '',
                  phone: newDispatch.phone || '',
                  email: newDispatch.email || '',
                  addressLine1: newDispatch.addressLine1,
                  landmark: newDispatch.landmark || '',
                  city: newDispatch.city || '',
                  country: 'India',
                  state: newDispatch.state || '',
                  pincode: newDispatch.pincode || '',
                };
                setCfg({ dispatchAddresses: [...cfg.dispatchAddresses, addr] });
                setDispatchModalOpen(false);
                setNewDispatch({ country: 'India', state: '27-Maharashtra' });
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
