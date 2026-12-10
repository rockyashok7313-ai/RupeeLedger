import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Users, Plus, Trash2, Pencil, Clock, History, ShieldAlert, Settings2 } from 'lucide-react';
import type {
  ActivityLogEntry,
  CustomFieldDef,
  InvoiceTemplateId,
  LoginLogEntry,
  PermissionModule,
  PermissionSet,
  StaffAccount,
  SuiteSettings,
} from '@/lib/gst-suite-types';
import { INVOICE_TEMPLATES } from '@/lib/gst-tools';
import { PERMISSION_MODULES, defaultRolePermissions } from '@/lib/gst-suite-store';
import { toast } from '@/hooks/use-toast';

interface Props {
  staffAccounts: StaffAccount[];
  onSaveStaff: (staff: StaffAccount) => void;
  onDeleteStaff: (id: string) => void;
  activityLogs: ActivityLogEntry[];
  loginLogs: LoginLogEntry[];
  suiteSettings: SuiteSettings;
  onUpdateSuiteSettings: (s: SuiteSettings) => void;
  onLogActivity: (action: 'Create' | 'Edit' | 'Delete', target: string, details: string) => void;
}

const WEEKDAYS = [
  { d: 1, label: 'Mon' },
  { d: 2, label: 'Tue' },
  { d: 3, label: 'Wed' },
  { d: 4, label: 'Thu' },
  { d: 5, label: 'Fri' },
  { d: 6, label: 'Sat' },
  { d: 0, label: 'Sun' },
];

export function TeamAndAuditWorkspace({
  staffAccounts,
  onSaveStaff,
  onDeleteStaff,
  activityLogs,
  loginLogs,
  suiteSettings,
  onUpdateSuiteSettings,
  onLogActivity,
}: Props) {
  const [staffOpen, setStaffOpen] = useState(false);
  const [editing, setEditing] = useState<StaffAccount | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffAccount['role']>('Billing Operator');
  const [active, setActive] = useState(true);
  const [permissions, setPermissions] = useState<Record<PermissionModule, PermissionSet>>(() =>
    defaultRolePermissions('Billing Operator'),
  );
  const [timeEnabled, setTimeEnabled] = useState(false);
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('19:00');
  const [allowedDays, setAllowedDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);

  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newTier, setNewTier] = useState('');

  const openModal = (s?: StaffAccount) => {
    setEditing(s || null);
    setName(s?.name || '');
    setPhone(s?.phone || '');
    setEmail(s?.email || '');
    setUserId(s?.userId || '');
    setPassword(s?.password || '');
    setRole(s?.role || 'Billing Operator');
    setActive(s ? s.active : true);
    setPermissions(s?.permissions || defaultRolePermissions('Billing Operator'));
    setTimeEnabled(Boolean(s?.timeAccess?.enabled));
    setStartTime(s?.timeAccess?.startTime || '09:30');
    setEndTime(s?.timeAccess?.endTime || '19:00');
    setAllowedDays(s?.timeAccess?.allowedDays || [1, 2, 3, 4, 5, 6]);
    setStaffOpen(true);
  };

  const handleSaveStaff = () => {
    if (!name.trim() || !userId.trim() || !password.trim()) {
      toast({ title: 'Required Fields', description: 'Name, User ID, and Password are required.', variant: 'destructive' });
      return;
    }
    const record: StaffAccount = {
      id: editing?.id || crypto.randomUUID(),
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      userId: userId.trim(),
      password: password.trim(),
      role,
      active,
      permissions,
      timeAccess: { enabled: timeEnabled, startTime, endTime, allowedDays },
      createdAt: editing?.createdAt || Date.now(),
    };
    onSaveStaff(record);
    onLogActivity(editing ? 'Edit' : 'Create', record.userId, `Staff account ${record.name} (${record.role})`);
    setStaffOpen(false);
    toast({ title: editing ? 'Staff Updated' : 'Staff Created', description: `User ID: ${record.userId}` });
  };

  const togglePerm = (mod: PermissionModule, key: keyof PermissionSet) => {
    setPermissions((prev) => ({
      ...prev,
      [mod]: { ...prev[mod], [key]: !prev[mod][key] },
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-headline text-2xl font-semibold flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" /> Staff Permissions, Audit Logs &amp; Billing Config
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Create up to 10 staff accounts with granular View/Add/Edit/Remove permissions, working hours lock, activity logs &amp; UPI/Signature settings.
        </p>
      </div>

      <Tabs defaultValue="staff" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="staff">Staff Accounts ({staffAccounts.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity Logs ({activityLogs.length})</TabsTrigger>
          <TabsTrigger value="logins">Login Logs ({loginLogs.length})</TabsTrigger>
          <TabsTrigger value="config">Invoice, UPI &amp; Custom Fields</TabsTrigger>
        </TabsList>

        <TabsContent value="staff" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-muted-foreground">
              Staff members can sign in from the Login screen using &ldquo;Login using User ID&rdquo;.
            </p>
            <Button onClick={() => openModal()}>
              <Plus className="h-4 w-4 mr-2" /> Add Staff Account
            </Button>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Staff Name</th>
                    <th className="p-3 text-left">User ID</th>
                    <th className="p-3 text-left">Role</th>
                    <th className="p-3 text-left">Time Access</th>
                    <th className="p-3 text-left">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {staffAccounts.length === 0 ? (
                    <tr><td colSpan={6} className="p-10 text-center text-muted-foreground">No staff accounts configured. Owner has full access.</td></tr>
                  ) : (
                    staffAccounts.map((s) => (
                      <tr key={s.id}>
                        <td className="p-3">
                          <div className="font-semibold">{s.name}</div>
                          <div className="text-xs text-muted-foreground">{s.phone || s.email}</div>
                        </td>
                        <td className="p-3 font-mono font-semibold text-primary">{s.userId}</td>
                        <td className="p-3"><Badge variant="outline">{s.role}</Badge></td>
                        <td className="p-3 text-xs">
                          {s.timeAccess?.enabled ? (
                            <span className="inline-flex items-center gap-1 text-warning font-medium">
                              <Clock className="h-3.5 w-3.5" /> {s.timeAccess.startTime}–{s.timeAccess.endTime}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">24×7 Allowed</span>
                          )}
                        </td>
                        <td className="p-3">
                          <Badge variant={s.active ? 'default' : 'secondary'}>{s.active ? 'Active' : 'Disabled'}</Badge>
                        </td>
                        <td className="p-3 text-right flex justify-end gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openModal(s)}><Pencil className="h-4 w-4" /></Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              if (confirm(`Delete staff account ${s.userId}?`)) {
                                onDeleteStaff(s.id);
                                onLogActivity('Delete', s.userId, `Removed staff ${s.name}`);
                              }
                            }}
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

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><History className="h-4 w-4 text-primary" /> Audit &amp; Activity Logs</CardTitle>
              <CardDescription>Tracks document creation, edits, conversions, prints, and deletions</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto max-h-[450px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b uppercase text-muted-foreground sticky top-0">
                  <tr>
                    <th className="p-3 text-left">Time</th>
                    <th className="p-3 text-left">Actor</th>
                    <th className="p-3 text-left">Action</th>
                    <th className="p-3 text-left">Module / Target</th>
                    <th className="p-3 text-left">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {activityLogs.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No activity recorded yet.</td></tr>
                  ) : (
                    activityLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="p-3 whitespace-nowrap text-muted-foreground">{new Date(l.timestamp).toLocaleString('en-IN')}</td>
                        <td className="p-3 font-semibold">{l.actor}</td>
                        <td className="p-3"><Badge variant="outline">{l.action}</Badge></td>
                        <td className="p-3 font-mono">{l.target}</td>
                        <td className="p-3 text-muted-foreground">{l.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logins">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><ShieldAlert className="h-4 w-4 text-primary" /> Login &amp; Device Logs</CardTitle>
              <CardDescription>Authentication history including Staff User ID and OTP sign-ins</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto max-h-[450px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b uppercase text-muted-foreground sticky top-0">
                  <tr>
                    <th className="p-3 text-left">Time</th>
                    <th className="p-3 text-left">Account / User</th>
                    <th className="p-3 text-left">Method</th>
                    <th className="p-3 text-left">Device</th>
                    <th className="p-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {loginLogs.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No login events recorded in this session yet.</td></tr>
                  ) : (
                    loginLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="p-3 whitespace-nowrap text-muted-foreground">{new Date(l.timestamp).toLocaleString('en-IN')}</td>
                        <td className="p-3 font-semibold">{l.actor}</td>
                        <td className="p-3">{l.method}</td>
                        <td className="p-3 text-muted-foreground truncate max-w-[260px]">{l.device}</td>
                        <td className="p-3">
                          <Badge variant={l.status === 'Success' ? 'default' : 'destructive'}>{l.status}</Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="config">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base"><Settings2 className="h-4 w-4 text-primary" /> UPI QR, Signature &amp; Templates</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-xs">Merchant UPI ID (renders dynamic QR on Invoices)</Label>
                  <Input
                    value={suiteSettings.upiId}
                    onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, upiId: e.target.value })}
                    placeholder="yourbusiness@okicici"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">UPI Payee Display Name</Label>
                  <Input
                    value={suiteSettings.upiName}
                    onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, upiName: e.target.value })}
                    placeholder="Business Legal Name"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Default Invoice Template (15+ options)</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={suiteSettings.defaultTemplate}
                    onChange={(e) =>
                      onUpdateSuiteSettings({ ...suiteSettings, defaultTemplate: e.target.value as InvoiceTemplateId })
                    }
                  >
                    {INVOICE_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.size})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Default Export / SEZ LUT Number</Label>
                  <Input
                    value={suiteSettings.defaultLutNumber || ''}
                    onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, defaultLutNumber: e.target.value })}
                    placeholder="AD270426000123A"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Authorized Digital Signature Image</Label>
                  <div className="flex items-center gap-3">
                    {suiteSettings.signatureBase64 && (
                      <img src={suiteSettings.signatureBase64} alt="Signature" className="h-12 border rounded p-1 bg-white" />
                    )}
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () =>
                          onUpdateSuiteSettings({ ...suiteSettings, signatureBase64: String(reader.result || '') });
                        reader.readAsDataURL(file);
                      }}
                    />
                  </div>
                </div>
                <div className="flex gap-4 text-xs pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={suiteSettings.showUpiQrOnInvoice}
                      onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, showUpiQrOnInvoice: e.target.checked })}
                    />
                    Show UPI QR on Invoices
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={suiteSettings.showSignatureOnInvoice}
                      onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, showSignatureOnInvoice: e.target.checked })}
                    />
                    Show Signature
                  </label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Custom Fields &amp; Price List Tiers</CardTitle>
                <CardDescription>Add extra invoice header fields and customer pricing tiers</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Custom Invoice Header Fields</Label>
                  <div className="flex gap-2">
                    <Input
                      value={newFieldLabel}
                      onChange={(e) => setNewFieldLabel(e.target.value)}
                      placeholder="e.g. Salesman Name, Warranty, LR No"
                    />
                    <Button
                      type="button"
                      onClick={() => {
                        if (!newFieldLabel.trim()) return;
                        const cf: CustomFieldDef = {
                          id: crypto.randomUUID(),
                          label: newFieldLabel.trim(),
                          appliesTo: 'invoice_header',
                        };
                        onUpdateSuiteSettings({ ...suiteSettings, customFields: [...suiteSettings.customFields, cf] });
                        setNewFieldLabel('');
                      }}
                    >
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {suiteSettings.customFields.map((cf) => (
                      <Badge key={cf.id} variant="secondary">
                        {cf.label}
                        <button
                          type="button"
                          className="ml-1.5 text-destructive"
                          onClick={() =>
                            onUpdateSuiteSettings({
                              ...suiteSettings,
                              customFields: suiteSettings.customFields.filter((x) => x.id !== cf.id),
                            })
                          }
                        >
                          ×
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t">
                  <Label className="text-xs font-semibold">Price List Tiers</Label>
                  <div className="flex gap-2">
                    <Input value={newTier} onChange={(e) => setNewTier(e.target.value)} placeholder="e.g. Export USD, VIP" />
                    <Button
                      type="button"
                      onClick={() => {
                        if (!newTier.trim() || suiteSettings.priceListTiers.includes(newTier.trim())) return;
                        onUpdateSuiteSettings({
                          ...suiteSettings,
                          priceListTiers: [...suiteSettings.priceListTiers, newTier.trim()],
                        });
                        setNewTier('');
                      }}
                    >
                      Add
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {suiteSettings.priceListTiers.map((t) => (
                      <Badge key={t} variant="outline">{t}</Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Staff Add/Edit Modal with GoGSTBill Permission Matrix */}
      <Dialog open={staffOpen} onOpenChange={setStaffOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit Staff — ${editing.name}` : 'Create Staff Account & Permissions'}</DialogTitle>
            <DialogDescription>Configure login User ID, role permission matrix, and working-hour restrictions.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rahul Sharma" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Email</Label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="rahul@company.in" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">User ID *</Label>
                <Input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="rahul_bill" className="font-mono" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Password *</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role Preset</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={role}
                  onChange={(e) => {
                    const r = e.target.value as StaffAccount['role'];
                    setRole(r);
                    setPermissions(defaultRolePermissions(r));
                  }}
                >
                  <option value="Manager">Manager</option>
                  <option value="Accountant">Accountant</option>
                  <option value="Billing Operator">Billing Operator</option>
                  <option value="Inventory Clerk">Inventory Clerk</option>
                  <option value="Viewer">Viewer</option>
                </select>
              </div>
            </div>

            {/* Granular Permission Matrix */}
            <div className="border rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 border-b">
                  <tr>
                    <th className="p-2.5 text-left">Module</th>
                    <th className="p-2.5 text-center">View</th>
                    <th className="p-2.5 text-center">Add</th>
                    <th className="p-2.5 text-center">Edit</th>
                    <th className="p-2.5 text-center">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {PERMISSION_MODULES.map((m) => (
                    <tr key={m.id}>
                      <td className="p-2.5 font-medium">{m.label}</td>
                      {(['view', 'add', 'edit', 'remove'] as const).map((act) => (
                        <td key={act} className="p-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(permissions[m.id]?.[act])}
                            onChange={() => togglePerm(m.id, act)}
                            className="h-4 w-4 accent-primary cursor-pointer"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Time-Based Access Control */}
            <div className="p-3.5 rounded-xl border bg-muted/30 space-y-3">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" checked={timeEnabled} onChange={(e) => setTimeEnabled(e.target.checked)} />
                  Enable Time-Based Access Restriction (Working Hours &amp; Days)
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                  Account Active
                </label>
              </div>
              {timeEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                  <div className="space-y-1">
                    <Label className="text-xs">Start Time</Label>
                    <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">End Time</Label>
                    <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Allowed Days</Label>
                    <div className="flex flex-wrap gap-1">
                      {WEEKDAYS.map((w) => {
                        const on = allowedDays.includes(w.d);
                        return (
                          <button
                            key={w.d}
                            type="button"
                            onClick={() =>
                              setAllowedDays(on ? allowedDays.filter((d) => d !== w.d) : [...allowedDays, w.d])
                            }
                            className={`px-2 py-1 rounded text-[11px] font-medium border ${
                              on ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground'
                            }`}
                          >
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setStaffOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveStaff}>Save Staff Account</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
