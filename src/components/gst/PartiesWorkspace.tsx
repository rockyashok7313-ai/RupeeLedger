import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Users, Plus, Search, Trash2, Pencil, Upload, Download, MessageSquare, ShieldCheck, FileText,
  Loader2, CheckCircle2, AlertTriangle, ExternalLink, KeyRound, Building2
} from 'lucide-react';
import type { BusinessDocument, PartyMeta, SuiteSettings } from '@/lib/gst-suite-types';
import type { Client } from '@/lib/types';
import {
  DOC_KIND_META,
  INDIAN_STATE_CODES,
  downloadTextFile,
  formatINR,
  lookupGstinPortal,
  validateGSTIN,
  type GstinPortalLookupResult,
  type PartyRegistrationType,
} from '@/lib/gst-tools';
import { createDefaultGoGstConfig } from '@/lib/gst-suite-store';
import { toast } from '@/hooks/use-toast';

interface Props {
  clients: Client[];
  setClients: (c: Client[]) => void;
  partyMeta: Record<string, PartyMeta>;
  onSavePartyMeta: (meta: PartyMeta) => void;
  documents: BusinessDocument[];
  suiteSettings: SuiteSettings;
  onUpdateSuiteSettings?: (next: SuiteSettings) => void;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onLogActivity: (action: 'Create' | 'Edit' | 'Delete' | 'Export', target: string, details: string) => void;
}

const GROUPS = ['All Groups', 'Retail', 'Wholesale', 'Distributor', 'VIP', 'Corporate', 'Supplier', 'Agent'];
const REGISTRATION_TYPES: PartyRegistrationType[] = [
  'Unregistered',
  'Regular',
  'Regular-Embassy/UN Body',
  'Regular-SEZ',
  'Regular - Deemed Exporter',
  'Composition',
];
const STATE_LABELS = Object.entries(INDIAN_STATE_CODES).map(([code, nm]) => `${nm} ( ${code} )`);

function resolveStateLabel(rawState?: string, stateCode?: string): string {
  if (stateCode && INDIAN_STATE_CODES[stateCode]) {
    return `${INDIAN_STATE_CODES[stateCode]} ( ${stateCode} )`;
  }
  if (!rawState) return '';
  const match = STATE_LABELS.find(
    (s) => s.toLowerCase() === rawState.toLowerCase() || s.toLowerCase().startsWith(rawState.toLowerCase() + ' ('),
  );
  return match || rawState;
}

export function PartiesWorkspace({
  clients,
  setClients,
  partyMeta,
  onSavePartyMeta,
  documents,
  suiteSettings,
  onUpdateSuiteSettings,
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
  const [contactPerson, setContactPerson] = useState('');
  const [type, setType] = useState<Client['type']>('client');
  const [gstin, setGstin] = useState('');
  const [registrationType, setRegistrationType] = useState<PartyRegistrationType>('Unregistered');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('India');
  const [pincode, setPincode] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [sameAsBilling, setSameAsBilling] = useState(true);
  const [shippingAddress, setShippingAddress] = useState('');
  const [group, setGroup] = useState('Retail');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [balanceType, setBalanceType] = useState<'Debit' | 'Credit'>('Debit');
  const [creditLimit, setCreditLimit] = useState('');
  const [creditDays, setCreditDays] = useState('30');
  const [priceTier, setPriceTier] = useState(suiteSettings.priceListTiers[0] || 'Retail');
  const [stateName, setStateName] = useState('');
  const [pan, setPan] = useState('');
  const [licenseNo, setLicenseNo] = useState('');
  const [customField1, setCustomField1] = useState('');
  const [customField2, setCustomField2] = useState('');
  const [faxNo, setFaxNo] = useState('');
  const [website, setWebsite] = useState('');
  const [note, setNote] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [gstSearching, setGstSearching] = useState(false);
  const [portalResult, setPortalResult] = useState<GstinPortalLookupResult | null>(null);
  const [showKeySetup, setShowKeySetup] = useState(false);
  const [inlineProvider, setInlineProvider] = useState<'gstincheck' | 'appyflow' | 'sandbox' | 'custom_api'>(
    (suiteSettings.goGstConfig?.gstLookupProvider && suiteSettings.goGstConfig.gstLookupProvider !== 'auto'
      ? suiteSettings.goGstConfig.gstLookupProvider
      : 'gstincheck') as 'gstincheck' | 'appyflow' | 'sandbox' | 'custom_api',
  );
  const [inlineApiKey, setInlineApiKey] = useState(suiteSettings.goGstConfig?.gstLookupApiKey || '');
  const [inlineApiSecret, setInlineApiSecret] = useState(suiteSettings.goGstConfig?.gstLookupApiSecret || '');
  const [inlineCustomUrl, setInlineCustomUrl] = useState(suiteSettings.goGstConfig?.gstLookupCustomUrl || '');

  const lastAutoSearchedRef = useRef<string>('');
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

  const duplicateGstinParty = useMemo(() => {
    const clean = gstin.trim().toUpperCase();
    if (clean.length !== 15) return null;
    return clients.find((c) => c.id !== editing?.id && (c.gstin || '').trim().toUpperCase() === clean) || null;
  }, [clients, editing?.id, gstin]);

  const applyPortalLookupResult = (result: GstinPortalLookupResult, overwriteExisting = false) => {
    setPortalResult(result);
    setGstin(result.gstin);
    setPan(result.pan);
    setStateName(resolveStateLabel(result.stateName, result.stateCode));
    setCountry(result.country || 'India');
    setRegistrationType(result.registrationType || 'Regular');

    if (result.found) {
      if (result.legalName && (overwriteExisting || !name.trim())) {
        setName(result.legalName);
      }
      if ((result.contactPerson || result.legalName) && (overwriteExisting || !contactPerson.trim())) {
        setContactPerson(result.contactPerson || result.legalName || '');
      }
      if (result.address1 && (overwriteExisting || !address1.trim())) {
        setAddress1(result.address1);
      }
      if (result.address2 && (overwriteExisting || !address2.trim())) {
        setAddress2(result.address2);
      }
      if (result.landmark && (overwriteExisting || !landmark.trim())) {
        setLandmark(result.landmark);
      }
      if (result.city && (overwriteExisting || !city.trim())) {
        setCity(result.city);
      }
      if (result.pincode && (overwriteExisting || !pincode.trim())) {
        setPincode(result.pincode);
      }
      if (result.fullAddress && (sameAsBilling || !shippingAddress.trim())) {
        setShippingAddress(result.fullAddress);
      }
    }
  };

  const runPortalLookup = async (
    rawGstin: string,
    options?: { manual?: boolean; overwrite?: boolean; keyOverride?: { provider: any; apiKey: string; apiSecret: string; customUrl: string } },
  ) => {
    const clean = rawGstin.trim().toUpperCase();
    if (!clean) return;
    const check = validateGSTIN(clean);
    if (!check.valid) {
      if (options?.manual) {
        toast({ title: 'Invalid GSTIN', description: check.error, variant: 'destructive' });
      }
      return;
    }

    // Immediate local state, PAN & registration type auto-fill before network call finishes
    setGstin(check.gstin);
    setPan(check.pan);
    setStateName(resolveStateLabel(check.stateName, check.stateCode));
    setCountry((prev) => prev || 'India');
    setRegistrationType((prev) => (prev === 'Unregistered' ? 'Regular' : prev));

    setGstSearching(true);
    const goCfg = suiteSettings.goGstConfig;
    const result = await lookupGstinPortal(check.gstin, {
      provider: options?.keyOverride?.provider ?? goCfg?.gstLookupProvider ?? 'auto',
      apiKey: options?.keyOverride?.apiKey ?? goCfg?.gstLookupApiKey,
      apiSecret: options?.keyOverride?.apiSecret ?? goCfg?.gstLookupApiSecret,
      customUrl: options?.keyOverride?.customUrl ?? goCfg?.gstLookupCustomUrl,
      skipCache: Boolean(options?.manual),
    });
    setGstSearching(false);

    if ('error' in result) {
      if (options?.manual) {
        toast({ title: 'Invalid GSTIN', description: result.error, variant: 'destructive' });
      }
      return;
    }

    applyPortalLookupResult(result, options?.overwrite ?? true);

    if (result.found) {
      toast({
        title: `GST Portal Verified (${result.status || 'Active'})`,
        description: `${result.legalName || result.gstin} · ${result.city || result.stateName} · PAN ${result.pan}`,
      });
    } else if (options?.manual) {
      toast({
        title: 'Local GSTIN Verified (State & PAN Filled)',
        description: result.message || `${check.stateName} · PAN ${check.pan}`,
      });
    }
  };

  // Automatically trigger GST portal lookup when a valid 15-character GSTIN is entered
  useEffect(() => {
    if (!editorOpen) return;
    const clean = gstin.trim().toUpperCase();
    if (clean.length !== 15) {
      if (clean.length === 0) {
        setPortalResult(null);
      }
      return;
    }

    const check = validateGSTIN(clean);
    if (!check.valid) return;

    // Immediate client-side auto-fill matching GoGSTBill behavior on 15 chars
    setPan(check.pan);
    setStateName(resolveStateLabel(check.stateName, check.stateCode));
    setRegistrationType((prev) => (prev === 'Unregistered' ? 'Regular' : prev));

    if (lastAutoSearchedRef.current === clean) return;
    const timer = setTimeout(() => {
      lastAutoSearchedRef.current = clean;
      void runPortalLookup(clean, { manual: false, overwrite: !editing });
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gstin, editorOpen]);

  const openModal = (party?: Client) => {
    setEditing(party || null);
    const m = party ? partyMeta[party.id] : undefined;
    const cleanGst = (party?.gstin || '').toUpperCase();
    lastAutoSearchedRef.current = cleanGst.length === 15 ? cleanGst : '';
    setPortalResult(null);
    setShowKeySetup(false);
    setGstSearching(false);

    setName(party?.name || '');
    setContactPerson(m?.contactPerson || '');
    setType(party?.type || 'client');
    setGstin(cleanGst);
    setRegistrationType(m?.registrationType || (cleanGst.length === 15 ? 'Regular' : 'Unregistered'));
    setPhone(party?.phone || '');
    setEmail(m?.email || '');
    setAddress1(m?.address1 || party?.address || '');
    setAddress2(m?.address2 || '');
    setLandmark(m?.landmark || '');
    setCity(m?.city || '');
    setCountry(m?.country || 'India');
    setPincode(m?.pincode || '');
    setDistanceKm(m?.distanceKm ? String(m.distanceKm) : '');
    setSameAsBilling(!m?.shippingAddress || m.shippingAddress === party?.address);
    setShippingAddress(m?.shippingAddress || party?.address || '');
    setGroup(m?.group || 'Retail');
    setOpeningBalance(m?.openingBalance !== undefined ? String(m.openingBalance) : '0');
    setBalanceType(m?.balanceType || 'Debit');
    setCreditLimit(m?.creditLimit ? String(m.creditLimit) : '');
    setCreditDays(m?.creditDays ? String(m.creditDays) : '30');
    setPriceTier(m?.priceTier || suiteSettings.priceListTiers[0] || 'Retail');
    setStateName(resolveStateLabel(m?.stateName, m?.stateCode));
    setPan(m?.pan || (cleanGst.length === 15 ? cleanGst.slice(2, 12) : ''));
    setLicenseNo(m?.customFields?.licenseNo || '');
    setCustomField1(m?.customFields?.customField1 || '');
    setCustomField2(m?.customFields?.customField2 || '');
    setFaxNo(m?.faxNo || '');
    setWebsite(m?.website || '');
    setNote(m?.note || '');
    setIsActive(m?.isActive ?? true);
    setEditorOpen(true);
  };

  const handleSaveInlineApiKey = async () => {
    if (!inlineApiKey.trim() && inlineProvider !== 'custom_api') {
      toast({ title: 'API Key Required', description: 'Paste your provider API key first.', variant: 'destructive' });
      return;
    }
    if (inlineProvider === 'custom_api' && !inlineCustomUrl.trim()) {
      toast({ title: 'Endpoint URL Required', description: 'Enter the HTTPS lookup endpoint URL.', variant: 'destructive' });
      return;
    }
    const baseGo = suiteSettings.goGstConfig || createDefaultGoGstConfig();
    if (onUpdateSuiteSettings) {
      onUpdateSuiteSettings({
        ...suiteSettings,
        goGstConfig: {
          ...baseGo,
          gstLookupProvider: inlineProvider,
          gstLookupApiKey: inlineApiKey.trim(),
          gstLookupApiSecret: inlineApiSecret.trim(),
          gstLookupCustomUrl: inlineCustomUrl.trim(),
        },
      });
    }
    setShowKeySetup(false);
    await runPortalLookup(gstin, {
      manual: true,
      overwrite: true,
      keyOverride: {
        provider: inlineProvider,
        apiKey: inlineApiKey.trim(),
        apiSecret: inlineApiSecret.trim(),
        customUrl: inlineCustomUrl.trim(),
      },
    });
  };

  const handleSave = () => {
    if (!name.trim()) {
      toast({ title: 'Company Name Required', description: 'Enter Company / Party Name.', variant: 'destructive' });
      return;
    }
    const check = gstin.trim() ? validateGSTIN(gstin) : null;
    const plainStateName = stateName ? stateName.replace(/\s*\(\s*\d{2}\s*\)\s*$/, '').trim() : (check?.valid ? check.stateName : '');
    const combinedAddress = [address1.trim(), address2.trim(), landmark.trim(), city.trim(), plainStateName, pincode.trim()]
      .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
      .join(', ');

    const id = editing?.id || crypto.randomUUID();
    const record: Client = {
      id,
      name: name.trim(),
      gstin: gstin.trim().toUpperCase(),
      phone: phone.trim(),
      address: combinedAddress || plainStateName,
      type: type || 'client',
      createdAt: editing?.createdAt || Date.now(),
    };
    const nextClients = editing
      ? clients.map((c) => (c.id === id ? record : c))
      : [...clients, record];
    setClients(nextClients);

    const parsedCodeMatch = stateName.match(/\((\s*\d{2}\s*)\)/);
    const resolvedStateCode = parsedCodeMatch?.[1]?.trim() || (check?.valid ? check.stateCode : undefined);

    onSavePartyMeta({
      clientId: id,
      group,
      contactPerson: contactPerson.trim() || undefined,
      registrationType,
      creditLimit: Number(creditLimit) || 0,
      creditDays: Number(creditDays) || 30,
      openingBalance: Number(openingBalance) || 0,
      balanceType,
      email: email.trim(),
      address1: address1.trim() || undefined,
      address2: address2.trim() || undefined,
      landmark: landmark.trim() || undefined,
      city: city.trim() || undefined,
      country: country.trim() || 'India',
      pincode: pincode.trim() || undefined,
      distanceKm: Number(distanceKm) || undefined,
      shippingAddress: sameAsBilling ? record.address : (shippingAddress.trim() || record.address),
      priceTier,
      stateCode: resolvedStateCode,
      stateName: plainStateName || undefined,
      pan: pan.trim().toUpperCase() || (check?.valid ? check.pan : undefined),
      faxNo: faxNo.trim() || undefined,
      website: website.trim() || undefined,
      note: note.trim() || undefined,
      isActive,
      gstStatus: portalResult?.status,
      gstRegDate: portalResult?.registrationDate,
      customFields: {
        licenseNo: licenseNo.trim(),
        customField1: customField1.trim(),
        customField2: customField2.trim(),
      },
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

      {/* Add / Edit Customer / Vendor Modal (GoGSTBill Parity + Live GST Portal Auto-Search) */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#00A878]" />
              {editing ? `Edit ${editing.name}` : 'Add Customer / Vendor'}
            </DialogTitle>
            <DialogDescription>
              Type or paste a 15-character GSTIN to automatically search GST Portal details &amp; auto-fill State, PAN, Registration Type, Company Name, and Billing Address.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 text-sm">
            {/* Section 1: Customer / Vendor Detail */}
            <div className="space-y-3 border rounded-xl p-4 bg-muted/15">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Customer / Vendor Detail</p>

              {/* Company Type Radio Selector */}
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="font-semibold text-muted-foreground w-28">Company Type</span>
                {([
                  ['client', 'Customer'],
                  ['vendor', 'Vendor'],
                  ['both', 'Customer / Vendor'],
                  ['agent', 'Agent'],
                ] as const).map(([val, lbl]) => (
                  <label key={val} className="flex items-center gap-1.5 cursor-pointer font-medium">
                    <input
                      type="radio"
                      name="companytype"
                      checked={(type || 'client') === val}
                      onChange={() => setType(val)}
                      className="accent-[#00A878]"
                    />
                    <span>{lbl}</span>
                  </label>
                ))}
              </div>

              {/* GSTIN + Auto-Search + Auto Fill Button */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs flex items-center justify-between">
                      <span>GSTIN (15-character — Auto-Searches on Entry)</span>
                      {gstSearching && (
                        <span className="inline-flex items-center gap-1 text-[#00A878] font-semibold">
                          <Loader2 className="h-3 w-3 animate-spin" /> Searching GST Portal...
                        </span>
                      )}
                    </Label>
                    <Input
                      value={gstin}
                      maxLength={15}
                      onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                      placeholder="27AAACT2727Q1ZW"
                      className="font-mono uppercase tracking-wider"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={gstSearching || gstin.trim().length < 15}
                    onClick={() => void runPortalLookup(gstin, { manual: true, overwrite: true })}
                    className="bg-[#00A878]/15 text-[#00A878] hover:bg-[#00A878]/25 border border-[#00A878]/30 shrink-0"
                  >
                    {gstSearching ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ShieldCheck className="h-4 w-4 mr-1.5" />}
                    Auto Fill
                  </Button>
                </div>

                {duplicateGstinParty && (
                  <div className="text-xs rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 flex items-center gap-2 text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Duplicate GSTIN alert: <strong>{duplicateGstinParty.name}</strong> already uses this GSTIN.</span>
                  </div>
                )}

                {portalResult && (
                  <div className={`text-xs rounded-lg border p-3 space-y-2 ${
                    portalResult.found
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200'
                      : 'bg-muted/40 border-border'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className={`h-4 w-4 ${portalResult.found ? 'text-[#00A878]' : 'text-amber-600'}`} />
                        {portalResult.found
                          ? `Verified on GST Portal · ${portalResult.status || 'Active'}${portalResult.registrationDate ? ` · Reg: ${portalResult.registrationDate}` : ''}`
                          : `GSTIN Format & Checksum Verified · ${portalResult.stateName} · PAN ${portalResult.pan}`}
                      </div>
                      {portalResult.tradeName && portalResult.tradeName !== portalResult.legalName && (
                        <button
                          type="button"
                          onClick={() => setName(portalResult.tradeName || name)}
                          className="text-[11px] underline text-[#00A878] font-medium"
                        >
                          Use Trade Name: {portalResult.tradeName}
                        </button>
                      )}
                    </div>

                    {!portalResult.found && portalResult.needsApiKey && (
                      <div className="space-y-2 text-[11px] text-muted-foreground">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>{portalResult.message}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowKeySetup((v) => !v)}
                              className="inline-flex items-center gap-1 text-[#00A878] font-semibold hover:underline"
                            >
                              <KeyRound className="h-3 w-3" /> {showKeySetup ? 'Hide API Key Setup' : 'Quick Connect API Key'}
                            </button>
                            <a
                              href="https://services.gst.gov.in/services/searchtp"
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                navigator.clipboard?.writeText(gstin.trim());
                                toast({ title: 'GSTIN Copied', description: `${gstin.trim()} copied — paste on official GST Portal.` });
                              }}
                              className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                            >
                              Search Official GST Portal <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        </div>

                        {showKeySetup && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t">
                            <select
                              className="h-8 rounded-md border bg-background px-2 text-xs text-foreground"
                              value={inlineProvider}
                              onChange={(e) => setInlineProvider(e.target.value as any)}
                            >
                              <option value="gstincheck">GSTINCheck</option>
                              <option value="appyflow">AppyFlow</option>
                              <option value="sandbox">Sandbox.co.in</option>
                              <option value="custom_api">Custom JSON URL</option>
                            </select>
                            <Input
                              type="password"
                              value={inlineApiKey}
                              onChange={(e) => setInlineApiKey(e.target.value)}
                              placeholder={inlineProvider === 'custom_api' ? 'Optional x-api-key' : 'Paste API Key / key_secret'}
                              className="h-8 text-xs"
                            />
                            {inlineProvider === 'sandbox' && (
                              <Input
                                type="password"
                                value={inlineApiSecret}
                                onChange={(e) => setInlineApiSecret(e.target.value)}
                                placeholder="Sandbox API Secret"
                                className="h-8 text-xs"
                              />
                            )}
                            {inlineProvider === 'custom_api' && (
                              <Input
                                value={inlineCustomUrl}
                                onChange={(e) => setInlineCustomUrl(e.target.value)}
                                placeholder="https://api.example.com/gstin/{gstin}"
                                className="h-8 text-xs font-mono sm:col-span-2"
                              />
                            )}
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void handleSaveInlineApiKey()}
                              className="h-8 text-xs bg-[#00A878] hover:bg-[#059669] text-white"
                            >
                              Save &amp; Retry Lookup
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Company Name *</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Legal / Company Name" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Contact Person</Label>
                  <Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder="Primary Contact Name" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Contact No</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 9876543210" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="accounts@company.in" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Registration Type</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={registrationType}
                    onChange={(e) => setRegistrationType(e.target.value as PartyRegistrationType)}
                  >
                    {REGISTRATION_TYPES.map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">PAN</Label>
                  <Input value={pan} maxLength={10} onChange={(e) => setPan(e.target.value.toUpperCase())} placeholder="AAACT2727Q" className="font-mono uppercase" />
                </div>
              </div>
            </div>

            {/* Section 2: Billing Address */}
            <div className="space-y-3 border rounded-xl p-4 bg-muted/15">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Billing Address</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Address Line 1</Label>
                  <Input value={address1} onChange={(e) => setAddress1(e.target.value)} placeholder="Door / Building / Street" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Address Line 2</Label>
                  <Input value={address2} onChange={(e) => setAddress2(e.target.value)} placeholder="Road / Locality" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Landmark</Label>
                  <Input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Area / Landmark" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">City *</Label>
                  <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Pune / Mumbai / Chennai" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Country *</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  >
                    {['India', 'United Arab Emirates', 'United States', 'United Kingdom', 'Singapore', 'Other'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">State *</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                  >
                    <option value="">Select State</option>
                    {STATE_LABELS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Pincode</Label>
                  <Input value={pincode} maxLength={6} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))} placeholder="411062" className="font-mono" />
                </div>
                <div className="flex gap-2 items-end">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Distance for E-Way Bill (Km)</Label>
                    <Input type="number" value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} placeholder="0" />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-10 text-xs shrink-0"
                    onClick={() => {
                      if (!pincode.trim()) {
                        toast({ title: 'Enter Pincode First', description: 'Pincode helps estimate inter-city distance.' });
                        return;
                      }
                      const est = city ? 45 : 120;
                      setDistanceKm(String(est));
                      toast({ title: 'Distance Estimated', description: `Set E-Way Bill distance to ${est} km (editable).` });
                    }}
                  >
                    Auto Fill
                  </Button>
                </div>
              </div>
            </div>

            {/* Section 3: Shipping Address, Group, Balance & Additional Details */}
            <div className="space-y-3 border rounded-xl p-4 bg-muted/15">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Shipping, Group &amp; Additional Details</p>
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsBilling}
                    onChange={(e) => setSameAsBilling(e.target.checked)}
                    className="accent-[#00A878]"
                  />
                  <span>Shipping Same as Billing</span>
                </label>
              </div>

              {!sameAsBilling && (
                <div className="space-y-1">
                  <Label className="text-xs">Shipping Address</Label>
                  <Input value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} placeholder="Separate shipping/delivery address" />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Group</Label>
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
                  <Label className="text-xs">Opening Balance</Label>
                  <div className="flex gap-1.5">
                    <Input type="number" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} className="font-mono" />
                    <select
                      className="h-10 rounded-md border border-input bg-background px-2 text-xs"
                      value={balanceType}
                      onChange={(e) => setBalanceType(e.target.value as 'Debit' | 'Credit')}
                    >
                      <option value="Debit">Debit</option>
                      <option value="Credit">Credit</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Credit Limit (₹)</Label>
                  <Input type="number" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder="0 = Unlimited" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Due Days</Label>
                  <Input type="number" value={creditDays} onChange={(e) => setCreditDays(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Website</Label>
                  <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">License No.</Label>
                  <Input value={licenseNo} onChange={(e) => setLicenseNo(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Custom Field 1</Label>
                  <Input value={customField1} onChange={(e) => setCustomField1(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Fax / Custom Field 2</Label>
                  <Input value={faxNo || customField2} onChange={(e) => { setFaxNo(e.target.value); setCustomField2(e.target.value); }} />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label className="text-xs">Note</Label>
                  <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal remarks or payment instructions" />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#00A878]"
                />
                <span>Enable (Company will be visible on all documents)</span>
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>Close</Button>
            <Button onClick={handleSave} className="bg-[#00A878] hover:bg-[#059669] text-white">Save</Button>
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
