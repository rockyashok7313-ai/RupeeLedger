import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Users, Plus, Search, Trash2, Pencil, Upload, Download, MessageSquare, ShieldCheck, FileText
} from 'lucide-react';
import type { BusinessDocument, PartyMeta, SuiteSettings } from '@/lib/gst-suite-types';
import type { Client } from '@/lib/types';
import { DOC_KIND_META, downloadTextFile, formatINR, validateGSTIN } from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';

interface Props {
  clients: Client[];
  setClients: (c: Client[]) => void;
  partyMeta: Record<string, PartyMeta>;
  onSavePartyMeta: (meta: PartyMeta) => void;
  documents: BusinessDocument[];
  suiteSettings: SuiteSettings;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onLogActivity: (action: 'Create' | 'Edit' | 'Delete' | 'Export', target: string, details: string) => void;
}

const GROUPS = ['All Groups', 'Retail', 'Wholesale', 'Distributor', 'VIP', 'Corporate', 'Supplier', 'Agent'];

export function PartiesWorkspace({
  clients,
  setClients,
  partyMeta,
  onSavePartyMeta,
  documents,
  suiteSettings,
  canAdd = true,
  canEdit = true,
  canDelete = true,
  onLogActivity,
}: Props) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'client' | 'vendor' | 'both' | 'agent'>('all');
  const [groupFilter, setGroupFilter] = useState('All Groups');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<Client['type']>('client');
  const [gstin, setGstin] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [group, setGroup] = useState('Retail');
  const [creditLimit, setCreditLimit] = useState('');
  const [creditDays, setCreditDays] = useState('30');
  const [priceTier, setPriceTier] = useState(suiteSettings.priceListTiers[0] || 'Retail');
  const [stateName, setStateName] = useState('');
  const [pan, setPan] = useState('');

  const [statementParty, setStatementParty] = useState<Client | null>(null);

  const partyBalances = useMemo(() => {
    const map = new Map<string, { receivable: number; payable: number }>();
    for (const d of documents) {
      if (d.status === 'cancelled' || d.status === 'draft') continue;
      const key = d.partyId || d.partyName;
      const cur = map.get(key) || { receivable: 0, payable: 0 };
      const due = Math.max(0, d.total - d.paidAmount);
      if (DOC_KIND_META[d.docKind].direction === 'sale') cur.receivable += due;
      if (DOC_KIND_META[d.docKind].direction === 'purchase') cur.payable += due;
      map.set(key, cur);
    }
    return map;
  }, [documents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (typeFilter !== 'all' && (c.type || 'client') !== typeFilter) return false;
      const meta = partyMeta[c.id];
      if (groupFilter !== 'All Groups' && (meta?.group || 'Retail') !== groupFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.gstin || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
      );
    });
  }, [clients, partyMeta, search, typeFilter, groupFilter]);

  const openModal = (party?: Client) => {
    setEditing(party || null);
    setName(party?.name || '');
    setType(party?.type || 'client');
    setGstin(party?.gstin || '');
    setPhone(party?.phone || '');
    setAddress(party?.address || '');
    const m = party ? partyMeta[party.id] : undefined;
    setEmail(m?.email || '');
    setShippingAddress(m?.shippingAddress || party?.address || '');
    setGroup(m?.group || 'Retail');
    setCreditLimit(m?.creditLimit ? String(m.creditLimit) : '');
    setCreditDays(m?.creditDays ? String(m.creditDays) : '30');
    setPriceTier(m?.priceTier || suiteSettings.priceListTiers[0] || 'Retail');
    setStateName(m?.stateName || '');
    setPan(m?.pan || '');
    setEditorOpen(true);
  };

  const handleGstinAutoFill = () => {
    if (!gstin.trim()) return;
    const check = validateGSTIN(gstin);
    if (!check.valid) {
      toast({ title: 'Invalid GSTIN', description: check.error, variant: 'destructive' });
      return;
    }
    setGstin(check.gstin);
    setStateName(`${check.stateCode} - ${check.stateName}`);
    setPan(check.pan);
    if (!address.trim()) setAddress(check.stateName);
    if (!shippingAddress.trim()) setShippingAddress(check.stateName);
    toast({
      title: '1-Click GSTIN Verified',
      description: `${check.stateName} · ${check.entityType} · PAN ${check.pan}`,
    });
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast({ title: 'Name Required', description: 'Enter party name.', variant: 'destructive' });
      return;
    }
    const id = editing?.id || crypto.randomUUID();
    const record: Client = {
      id,
      name: name.trim(),
      gstin: gstin.trim().toUpperCase(),
      phone: phone.trim(),
      address: address.trim(),
      type: type || 'client',
      createdAt: editing?.createdAt || Date.now(),
    };
    const nextClients = editing
      ? clients.map((c) => (c.id === id ? record : c))
      : [...clients, record];
    setClients(nextClients);

    const check = record.gstin ? validateGSTIN(record.gstin) : null;
    onSavePartyMeta({
      clientId: id,
      group,
      creditLimit: Number(creditLimit) || 0,
      creditDays: Number(creditDays) || 30,
      email: email.trim(),
      shippingAddress: shippingAddress.trim() || record.address,
      priceTier,
      stateCode: check?.valid ? check.stateCode : undefined,
      stateName: stateName || (check?.valid ? check.stateName : undefined),
      pan: pan || (check?.valid ? check.pan : undefined),
    });
    onLogActivity(editing ? 'Edit' : 'Create', record.name, `${editing ? 'Updated' : 'Added'} ${record.type} party`);
    setEditorOpen(false);
    toast({ title: editing ? 'Party Updated' : 'Party Added', description: record.name });
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const rows = text.split(/\r?\n/).filter((r) => r.trim());
      const added: Client[] = [];
      for (let i = 0; i < rows.length; i++) {
        const cols = rows[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (i === 0 && /name/i.test(cols[0])) continue;
        if (!cols[0]) continue;
        added.push({
          id: crypto.randomUUID(),
          name: cols[0],
          type: (['client', 'vendor', 'both', 'agent'].includes(cols[1]) ? cols[1] : 'client') as Client['type'],
          gstin: (cols[2] || '').toUpperCase(),
          phone: cols[3] || '',
          address: cols[4] || '',
          createdAt: Date.now(),
        });
      }
      if (added.length) {
        setClients([...clients, ...added]);
        onLogActivity('Create', `${added.length} Parties`, 'Bulk CSV import');
        toast({ title: 'Imported Parties', description: `${added.length} customers/vendors added.` });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const header = 'Name,Type,GSTIN,Phone,Address,Group,CreditLimit';
    const lines = clients.map((c) => {
      const m = partyMeta[c.id];
      return [c.name, c.type || 'client', c.gstin, c.phone, c.address, m?.group || 'Retail', m?.creditLimit || 0]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',');
    });
    downloadTextFile([header, ...lines].join('\n'), 'parties-export.csv', 'text/csv;charset=utf-8');
    onLogActivity('Export', 'Parties CSV', `Exported ${clients.length} parties`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-semibold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" /> Customers &amp; Vendors Master
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            1-click GSTIN lookup, customer groups, credit limits, party statements &amp; WhatsApp reminders.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center justify-center h-9 px-3 rounded-md border border-input bg-background text-xs font-medium cursor-pointer hover:bg-muted">
            <Upload className="h-3.5 w-3.5 mr-1.5" /> Import CSV
            <input type="file" accept=".csv,.txt" className="hidden" onChange={handleImportCsv} />
          </label>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
          </Button>
          {canAdd && (
            <Button onClick={() => openModal()}>
              <Plus className="h-4 w-4 mr-2" /> Add Customer / Vendor
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, GSTIN, or phone..."
            className="pl-9"
          />
        </div>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
        >
          <option value="all">All Types</option>
          <option value="client">Customers</option>
          <option value="vendor">Vendors / Suppliers</option>
          <option value="both">Both</option>
          <option value="agent">Agents</option>
        </select>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
        >
          {GROUPS.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="py-14 text-center text-muted-foreground text-sm">
              No parties match your filter. Click &ldquo;Add Customer / Vendor&rdquo; or use 1-Click GSTIN creation.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Party &amp; Group</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">GSTIN</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3 text-right">Credit Limit</th>
                    <th className="p-3 text-right">Receivable / Payable</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((c) => {
                    const m = partyMeta[c.id];
                    const bal = partyBalances.get(c.id) || partyBalances.get(c.name) || { receivable: 0, payable: 0 };
                    return (
                      <tr key={c.id} className="hover:bg-muted/30">
                        <td className="p-3">
                          <div className="font-semibold">{c.name}</div>
                          <div className="text-xs text-muted-foreground">{m?.group || 'Retail'} · {m?.priceTier || 'Retail'} tier</div>
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className="capitalize">{c.type || 'client'}</Badge>
                        </td>
                        <td className="p-3 font-mono text-xs">{c.gstin || '-'}</td>
                        <td className="p-3 text-xs">
                          <div>{c.phone || '-'}</div>
                          <div className="text-muted-foreground truncate max-w-[180px]">{c.address}</div>
                        </td>
                        <td className="p-3 text-right font-mono text-xs">
                          {m?.creditLimit ? formatINR(m.creditLimit) : 'No limit'}
                        </td>
                        <td className="p-3 text-right font-mono text-xs">
                          {bal.receivable > 0 && <div className="text-credit font-semibold">Recv: {formatINR(bal.receivable)}</div>}
                          {bal.payable > 0 && <div className="text-debit font-semibold">Pay: {formatINR(bal.payable)}</div>}
                          {bal.receivable === 0 && bal.payable === 0 && <span className="text-muted-foreground">Settled</span>}
                        </td>
                        <td className="p-3">
                          <div className="flex justify-end gap-1">
                            <Button size="icon" variant="ghost" title="Party Statement" onClick={() => setStatementParty(c)}>
                              <FileText className="h-4 w-4" />
                            </Button>
                            {bal.receivable > 0 && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Send WhatsApp Reminder"
                                onClick={() => {
                                  const msg = `Hello ${c.name}, your outstanding balance is ${formatINR(bal.receivable)}. Please settle at your earliest convenience.${suiteSettings.upiId ? ` UPI: ${suiteSettings.upiId}` : ''}`;
                                  const ph = (c.phone || '').replace(/\D/g, '');
                                  window.open(
                                    ph ? `https://wa.me/${ph.length === 10 ? '91' + ph : ph}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`,
                                    '_blank',
                                    'noopener,noreferrer',
                                  );
                                }}
                              >
                                <MessageSquare className="h-4 w-4 text-credit" />
                              </Button>
                            )}
                            {canEdit && (
                              <Button size="icon" variant="ghost" title="Edit" onClick={() => openModal(c)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="text-destructive"
                                onClick={() => {
                                  if (confirm(`Delete ${c.name}?`)) {
                                    setClients(clients.filter((x) => x.id !== c.id));
                                    onLogActivity('Delete', c.name, 'Removed party');
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Party Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : 'Add Customer / Vendor'}</DialogTitle>
            <DialogDescription>Enter GSTIN and click Verify &amp; Auto-Fill for 1-click state/PAN extraction.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 flex gap-2 items-end">
              <div className="flex-1 space-y-1">
                <Label className="text-xs">GSTIN (15-character)</Label>
                <Input
                  value={gstin}
                  maxLength={15}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="27AABCU9603R1ZM"
                  className="font-mono uppercase"
                />
              </div>
              <Button type="button" variant="secondary" onClick={handleGstinAutoFill}>
                <ShieldCheck className="h-4 w-4 mr-1.5" /> 1-Click Auto-Fill
              </Button>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Party Name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Industries Pvt Ltd" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Party Type</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={type || 'client'}
                onChange={(e) => setType(e.target.value as any)}
              >
                <option value="client">Customer (Client)</option>
                <option value="vendor">Vendor (Supplier)</option>
                <option value="both">Both Customer &amp; Vendor</option>
                <option value="agent">Agent / Broker</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Customer Group</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
              >
                {GROUPS.filter((g) => g !== 'All Groups').map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Price List Tier</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={priceTier}
                onChange={(e) => setPriceTier(e.target.value)}
              >
                {suiteSettings.priceListTiers.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 9876543210" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="accounts@company.in" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Credit Limit (₹)</Label>
              <Input type="number" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder="0 = Unlimited" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Credit Period (Days)</Label>
              <Input type="number" value={creditDays} onChange={(e) => setCreditDays(e.target.value)} />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label className="text-xs">Billing Address</Label>
              <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Complete billing address" />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label className="text-xs">Shipping Address</Label>
              <Input value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} placeholder="Leave same as billing" />
            </div>
            {(stateName || pan) && (
              <div className="sm:col-span-2 text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-lg flex gap-4">
                {stateName && <span>State: <strong>{stateName}</strong></span>}
                {pan && <span>PAN: <strong className="font-mono">{pan}</strong></span>}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Party</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Party Statement Modal */}
      <Dialog open={Boolean(statementParty)} onOpenChange={(o) => !o && setStatementParty(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Party Ledger Statement — {statementParty?.name}</DialogTitle>
            <DialogDescription>GSTIN: {statementParty?.gstin || 'Unregistered'}</DialogDescription>
          </DialogHeader>
          {statementParty && (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 border-b">
                  <tr>
                    <th className="p-2.5 text-left">Date</th>
                    <th className="p-2.5 text-left">Doc No</th>
                    <th className="p-2.5 text-left">Type</th>
                    <th className="p-2.5 text-right">Amount</th>
                    <th className="p-2.5 text-right">Paid</th>
                    <th className="p-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {documents
                    .filter((d) => d.partyId === statementParty.id || d.partyName === statementParty.name)
                    .map((d) => (
                      <tr key={d.id}>
                        <td className="p-2.5">{new Date(d.date).toLocaleDateString('en-IN')}</td>
                        <td className="p-2.5 font-mono font-semibold">{d.docNumber}</td>
                        <td className="p-2.5">{DOC_KIND_META[d.docKind].shortLabel}</td>
                        <td className="p-2.5 text-right font-mono">{formatINR(d.total, d.currency)}</td>
                        <td className="p-2.5 text-right font-mono text-credit">{formatINR(d.paidAmount, d.currency)}</td>
                        <td className="p-2.5 text-right font-mono font-semibold">
                          {formatINR(Math.max(0, d.total - d.paidAmount), d.currency)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
