import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Plus, Search, Printer, QrCode, Truck, Copy, ArrowRightLeft, Trash2, Pencil,
  Sparkles, Upload, AlertTriangle, CheckCircle2, FileText
} from 'lucide-react';
import type {
  BusinessDocument,
  DocKind,
  DocumentLineItem,
  EInvoiceMeta,
  EWayBillMeta,
  PartyMeta,
  ProductMeta,
  SuiteSettings,
} from '@/lib/gst-suite-types';
import type { BusinessProfile, Client, InventoryItem, Invoice } from '@/lib/types';
import { DOC_KIND_META, formatINR, getCurrentFYShort, lookupGstinPortal, validateGSTIN } from '@/lib/gst-tools';
import { DocumentPrintDialog } from './DocumentTemplateRenderer';
import { EInvoiceModal, EWayBillModal } from './ComplianceModals';
import { toast } from '@/hooks/use-toast';

interface Props {
  mode: 'sale' | 'purchase' | 'other';
  documents: BusinessDocument[];
  onSaveDocument: (doc: BusinessDocument, stockDelta?: boolean) => void;
  onDeleteDocument: (docId: string) => void;
  clients: Client[];
  setClients: (c: Client[]) => void;
  partyMeta: Record<string, PartyMeta>;
  inventory: InventoryItem[];
  setInventory: (i: InventoryItem[]) => void;
  productMeta: Record<string, ProductMeta>;
  businessProfile: BusinessProfile;
  suiteSettings: SuiteSettings;
  invoices: Invoice[];
  setInvoices: (i: Invoice[]) => void;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  quickCreateRequest?: { kind: DocKind; nonce: number } | null;
  onLogActivity: (action: 'Create' | 'Edit' | 'Delete' | 'Convert' | 'Print' | 'Compliance', target: string, details: string) => void;
}

const DOC_KINDS_BY_MODE: Record<'sale' | 'purchase' | 'other', DocKind[]> = {
  sale: ['tax_invoice', 'retail_pos', 'quotation', 'proforma', 'sales_order', 'export_invoice', 'sez_invoice', 'credit_note'],
  purchase: ['purchase_invoice', 'purchase_order', 'debit_note', 'job_work_in'],
  other: ['delivery_challan', 'job_work_out', 'service_request', 'packing_list'],
};

function makeLine(defaults?: Partial<DocumentLineItem>): DocumentLineItem {
  return {
    id: crypto.randomUUID(),
    name: '',
    hsnCode: '',
    unit: 'NOS',
    quantity: 1,
    rate: 0,
    discountPercent: 0,
    taxPercent: 18,
    cessPercent: 0,
    amount: 0,
    ...defaults,
  };
}

export function DocumentWorkspace({
  mode,
  documents,
  onSaveDocument,
  onDeleteDocument,
  clients,
  setClients,
  partyMeta,
  inventory,
  setInventory,
  productMeta,
  businessProfile,
  suiteSettings,
  invoices,
  setInvoices,
  canAdd = true,
  canEdit = true,
  canDelete = true,
  quickCreateRequest,
  onLogActivity,
}: Props) {
  const allowedKinds = DOC_KINDS_BY_MODE[mode];
  const [selectedKindFilter, setSelectedKindFilter] = useState<DocKind | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [updateMasterPurchasePrice, setUpdateMasterPurchasePrice] = useState(false);

  React.useEffect(() => {
    if (quickCreateRequest && allowedKinds.includes(quickCreateRequest.kind)) {
      openNewEditor(quickCreateRequest.kind);
    }
  }, [quickCreateRequest?.nonce]);

  // Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<BusinessDocument | null>(null);
  const [docKind, setDocKind] = useState<DocKind>(allowedKinds[0]);
  const [docNumber, setDocNumber] = useState('');
  const [docDate, setDocDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10));
  const [partyId, setPartyId] = useState('');
  const [partyName, setPartyName] = useState('');
  const [partyGstin, setPartyGstin] = useState('');
  const [partyPhone, setPartyPhone] = useState('');
  const [partyAddress, setPartyAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  const [supplyMode, setSupplyMode] = useState<'CGST+SGST' | 'IGST' | 'ZERO_RATED'>('CGST+SGST');
  const [gstCalcType, setGstCalcType] = useState<'excluding' | 'including'>('excluding');
  const [currency, setCurrency] = useState('INR');
  const [exchangeRate, setExchangeRate] = useState('1');
  const [lutNumber, setLutNumber] = useState(suiteSettings.defaultLutNumber || '');
  const [poRefNo, setPoRefNo] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [priceTier, setPriceTier] = useState(suiteSettings.priceListTiers[0] || 'Retail');
  const [tcsAmount, setTcsAmount] = useState('0');
  const [autoRoundoff, setAutoRoundoff] = useState(true);
  const [status, setStatus] = useState<BusinessDocument['status']>('sent');
  const [terms, setTerms] = useState(businessProfile.invoiceSettings?.defaultTerms || '');
  const [notes, setNotes] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [lines, setLines] = useState<DocumentLineItem[]>([makeLine()]);
  const [convertedFromId, setConvertedFromId] = useState<string | undefined>(undefined);

  // Quick Add Party
  const [quickPartyOpen, setQuickPartyOpen] = useState(false);
  const [qpName, setQpName] = useState('');
  const [qpGstin, setQpGstin] = useState('');
  const [qpPhone, setQpPhone] = useState('');
  const [qpAddress, setQpAddress] = useState('');
  const [qpSearching, setQpSearching] = useState(false);

  // AI Purchase Import Modal
  const [aiImportOpen, setAiImportOpen] = useState(false);
  const [aiRawText, setAiRawText] = useState('');

  // Print & Compliance Modals
  const [printDoc, setPrintDoc] = useState<BusinessDocument | null>(null);
  const [eInvDoc, setEInvDoc] = useState<BusinessDocument | null>(null);
  const [ewbDoc, setEwbDoc] = useState<BusinessDocument | null>(null);

  const modeDocs = useMemo(
    () =>
      documents
        .filter((d) => allowedKinds.includes(d.docKind))
        .sort((a, b) => b.date - a.date),
    [documents, allowedKinds],
  );

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modeDocs.filter((d) => {
      if (selectedKindFilter !== 'ALL' && d.docKind !== selectedKindFilter) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.docNumber.toLowerCase().includes(q) ||
        d.partyName.toLowerCase().includes(q) ||
        (d.partyGstin || '').toLowerCase().includes(q)
      );
    });
  }, [modeDocs, selectedKindFilter, statusFilter, search]);

  const nextDocNumber = (kind: DocKind) => {
    const prefix = DOC_KIND_META[kind].prefix;
    const count = documents.filter((d) => d.docKind === kind).length + 1;
    const fy = suiteSettings.financialYear && suiteSettings.financialYear !== 'All Years'
      ? suiteSettings.financialYear
      : getCurrentFYShort();
    return `${prefix}-${fy}-${String(count).padStart(4, '0')}`;
  };

  const openNewEditor = (kind: DocKind = allowedKinds[0], seedDoc?: Partial<BusinessDocument>) => {
    setEditingDoc(null);
    setDocKind(kind);
    setDocNumber(seedDoc?.docNumber || nextDocNumber(kind));
    setDocDate(new Date().toISOString().slice(0, 10));
    setDueDate(new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10));
    setPartyId(seedDoc?.partyId || '');
    setPartyName(seedDoc?.partyName || '');
    setPartyGstin(seedDoc?.partyGstin || '');
    setPartyPhone(seedDoc?.partyPhone || '');
    setPartyAddress(seedDoc?.partyAddress || '');
    setShippingAddress(seedDoc?.shippingAddress || '');
    setPlaceOfSupply(seedDoc?.placeOfSupply || '');
    const isZero = kind === 'sez_invoice' || kind === 'export_invoice';
    setSupplyMode(seedDoc?.supplyMode || (isZero ? 'ZERO_RATED' : 'CGST+SGST'));
    setGstCalcType(seedDoc?.gstCalculationType || 'excluding');
    setCurrency(seedDoc?.currency || (kind === 'export_invoice' ? 'USD' : 'INR'));
    setExchangeRate(String(seedDoc?.exchangeRate || (kind === 'export_invoice' ? 84 : 1)));
    setLutNumber(seedDoc?.lutNumber || suiteSettings.defaultLutNumber || '');
    setPoRefNo(seedDoc?.poRefNo || '');
    setVehicleNo(seedDoc?.vehicleNo || '');
    setTcsAmount(String(seedDoc?.tcsAmount || 0));
    setStatus('sent');
    setTerms(seedDoc?.terms || businessProfile.invoiceSettings?.defaultTerms || '');
    setNotes(seedDoc?.notes || '');
    setCustomFields(seedDoc?.customFields || {});
    setConvertedFromId(seedDoc?.convertedFromId);
    setLines(seedDoc?.items?.length ? seedDoc.items.map((i) => ({ ...i, id: crypto.randomUUID() })) : [makeLine()]);
    setEditorOpen(true);
  };

  const openEditEditor = (doc: BusinessDocument) => {
    setEditingDoc(doc);
    setDocKind(doc.docKind);
    setDocNumber(doc.docNumber);
    setDocDate(new Date(doc.date).toISOString().slice(0, 10));
    setDueDate(doc.dueDate ? new Date(doc.dueDate).toISOString().slice(0, 10) : '');
    setPartyId(doc.partyId || '');
    setPartyName(doc.partyName);
    setPartyGstin(doc.partyGstin || '');
    setPartyPhone(doc.partyPhone || '');
    setPartyAddress(doc.partyAddress || '');
    setShippingAddress(doc.shippingAddress || '');
    setPlaceOfSupply(doc.placeOfSupply || '');
    setSupplyMode(doc.supplyMode);
    setGstCalcType(doc.gstCalculationType);
    setCurrency(doc.currency);
    setExchangeRate(String(doc.exchangeRate || 1));
    setLutNumber(doc.lutNumber || '');
    setPoRefNo(doc.poRefNo || '');
    setVehicleNo(doc.vehicleNo || '');
    setTcsAmount(String(doc.tcsAmount || 0));
    setStatus(doc.status);
    setTerms(doc.terms || '');
    setNotes(doc.notes || '');
    setCustomFields(doc.customFields || {});
    setConvertedFromId(doc.convertedFromId);
    setLines(doc.items.length ? doc.items : [makeLine()]);
    setEditorOpen(true);
  };

  const handleSelectParty = (id: string) => {
    setPartyId(id);
    const c = clients.find((p) => p.id === id);
    if (!c) return;
    setPartyName(c.name);
    setPartyGstin(c.gstin || '');
    setPartyPhone(c.phone || '');
    setPartyAddress(c.address || '');
    const meta = partyMeta[c.id];
    setShippingAddress(meta?.shippingAddress || c.address || '');
    if (meta?.priceTier) setPriceTier(meta.priceTier);
    if (c.gstin && c.gstin.length >= 2) {
      const check = validateGSTIN(c.gstin);
      setPlaceOfSupply(`${check.stateCode}-${check.stateName}`);
      if (businessProfile.gstin && businessProfile.gstin.length >= 2 && docKind !== 'sez_invoice' && docKind !== 'export_invoice') {
        setSupplyMode(c.gstin.slice(0, 2) === businessProfile.gstin.slice(0, 2) ? 'CGST+SGST' : 'IGST');
      }
    }
  };

  const handleLineInventoryPick = (lineId: string, invId: string) => {
    const item = inventory.find((i) => i.id === invId);
    if (!item) return;
    const pMeta = productMeta[item.id];
    const tierPrice = pMeta?.priceList?.[priceTier];
    const rate =
      DOC_KIND_META[docKind].direction === 'purchase'
        ? pMeta?.purchasePrice || item.basePrice
        : tierPrice ?? item.basePrice;
    const firstBatch = pMeta?.batches?.find((b) => b.qty > 0);
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? {
              ...l,
              inventoryId: item.id,
              name: item.name,
              hsnCode: item.hsnCode || '',
              unit: (item.unit || 'NOS').split('-')[0],
              rate,
              taxPercent: item.taxRate,
              batchNo: firstBatch?.batchNo || l.batchNo,
              expiryDate: firstBatch?.expiryDate || l.expiryDate,
              size: firstBatch?.size || l.size,
              color: firstBatch?.color || l.color,
            }
          : l,
      ),
    );
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let discountTotal = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let cess = 0;

    const computedItems = lines.map((line) => {
      const qty = Number(line.quantity) || 0;
      const rate = Number(line.rate) || 0;
      const discPct = Number(line.discountPercent) || 0;
      const gross = qty * rate;
      const disc = (gross * discPct) / 100;
      const net = Math.max(0, gross - disc);
      const gstPct = supplyMode === 'ZERO_RATED' ? 0 : Number(line.taxPercent) || 0;
      const cessPct = supplyMode === 'ZERO_RATED' ? 0 : Number(line.cessPercent) || 0;

      const taxable =
        gstCalcType === 'including' && gstPct + cessPct > 0
          ? net / (1 + (gstPct + cessPct) / 100)
          : net;
      const taxAmt = (taxable * gstPct) / 100;
      const cessAmt = (taxable * cessPct) / 100;
      const lineTotal = taxable + taxAmt + cessAmt;

      subtotal += taxable;
      discountTotal += disc;
      cess += cessAmt;
      if (supplyMode === 'CGST+SGST') {
        cgst += taxAmt / 2;
        sgst += taxAmt / 2;
      } else if (supplyMode === 'IGST') {
        igst += taxAmt;
      }
      return { ...line, amount: Math.round((lineTotal + Number.EPSILON) * 100) / 100 };
    });

    const tcs = Number(tcsAmount) || 0;
    const rawTotal = subtotal + cgst + sgst + igst + cess + tcs;
    const rounded = autoRoundoff ? Math.round(rawTotal) : Math.round((rawTotal + Number.EPSILON) * 100) / 100;
    const roundoff = Math.round((rounded - rawTotal + Number.EPSILON) * 100) / 100;
    const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

    return {
      items: computedItems,
      subtotal: round2(subtotal),
      discountTotal: round2(discountTotal),
      cgst: round2(cgst),
      sgst: round2(sgst),
      igst: round2(igst),
      cess: round2(cess),
      tcsAmount: round2(tcs),
      roundoff,
      total: rounded,
    };
  }, [lines, supplyMode, gstCalcType, tcsAmount, autoRoundoff]);

  // Credit Limit warning
  const creditLimitWarning = useMemo(() => {
    if (!partyId || DOC_KIND_META[docKind].direction !== 'sale') return null;
    const limit = partyMeta[partyId]?.creditLimit || 0;
    if (limit <= 0) return null;
    const existingDue = documents
      .filter((d) => d.partyId === partyId && DOC_KIND_META[d.docKind].direction === 'sale' && d.status !== 'paid' && d.status !== 'cancelled' && d.id !== editingDoc?.id)
      .reduce((s, d) => s + Math.max(0, d.total - d.paidAmount), 0);
    if (existingDue + totals.total > limit) {
      return `Credit limit exceeded! Outstanding (${formatINR(existingDue)}) + New Bill (${formatINR(totals.total)}) > Limit (${formatINR(limit)}).`;
    }
    return null;
  }, [partyId, docKind, partyMeta, documents, editingDoc, totals.total]);

  const handleSave = () => {
    if (!partyName.trim()) {
      toast({ title: 'Party Name Required', description: 'Select or enter a customer/vendor name.', variant: 'destructive' });
      return;
    }
    if (!totals.items.some((i) => i.name.trim())) {
      toast({ title: 'Add Line Items', description: 'Please add at least one product or service.', variant: 'destructive' });
      return;
    }

    const now = Date.now();
    const doc: BusinessDocument = {
      id: editingDoc?.id || crypto.randomUUID(),
      docKind,
      docNumber: docNumber.trim() || nextDocNumber(docKind),
      date: new Date(`${docDate}T12:00:00`).getTime(),
      dueDate: dueDate ? new Date(`${dueDate}T12:00:00`).getTime() : undefined,
      financialYear: suiteSettings.financialYear === 'All Years' ? getCurrentFYShort() : suiteSettings.financialYear,
      partyId: partyId || undefined,
      partyName: partyName.trim(),
      partyGstin: partyGstin.trim().toUpperCase(),
      partyPhone: partyPhone.trim(),
      partyAddress: partyAddress.trim(),
      shippingAddress: shippingAddress.trim(),
      placeOfSupply: placeOfSupply.trim(),
      supplyMode,
      gstCalculationType: gstCalcType,
      currency,
      exchangeRate: Number(exchangeRate) || 1,
      lutNumber: lutNumber.trim(),
      poRefNo: poRefNo.trim(),
      vehicleNo: vehicleNo.trim().toUpperCase(),
      items: totals.items.filter((i) => i.name.trim()),
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      cgst: totals.cgst,
      sgst: totals.sgst,
      igst: totals.igst,
      cess: totals.cess,
      tcsAmount: totals.tcsAmount,
      roundoff: totals.roundoff,
      total: totals.total,
      paidAmount: editingDoc?.paidAmount || (status === 'paid' ? totals.total : 0),
      status,
      convertedFromId,
      eInvoice: editingDoc?.eInvoice,
      eWayBill: editingDoc?.eWayBill,
      customFields,
      terms,
      notes,
      createdAt: editingDoc?.createdAt || now,
      updatedAt: now,
    };

    // Real-time inventory stock update for new documents
    const stockAction = DOC_KIND_META[docKind].affectsStock;
    if (!editingDoc && stockAction !== 'none') {
      const deltaSign = stockAction === 'in' ? 1 : -1;
      const nextInventory = inventory.map((inv) => {
        const matchedQty = doc.items
          .filter((li) => li.inventoryId === inv.id)
          .reduce((s, li) => s + li.quantity, 0);
        if (!matchedQty) return inv;
        return { ...inv, currentStock: inv.currentStock + deltaSign * matchedQty };
      });
      setInventory(nextInventory);
    }

    // Mirror primary GST Sale invoices into legacy `invoices` list so GSTR-1 & Reports stay synchronized
    if (!editingDoc && ['tax_invoice', 'retail_pos', 'export_invoice', 'sez_invoice', 'credit_note'].includes(docKind)) {
      const legacyInvoice: Invoice = {
        id: doc.id,
        invoiceNumber: doc.docNumber,
        type: docKind === 'credit_note' ? 'Credit Note' : 'Tax Invoice',
        clientId: doc.partyId || doc.partyName,
        clientName: doc.partyName,
        customerGstin: doc.partyGstin,
        customerAddress: doc.partyAddress,
        date: doc.date,
        dueDate: doc.dueDate || doc.date,
        currency: doc.currency,
        exchangeRate: doc.exchangeRate,
        gstCalculationType: doc.gstCalculationType,
        gstType: doc.supplyMode === 'IGST' ? 'IGST' : 'CGST+SGST',
        subtotal: doc.subtotal,
        cgst: doc.cgst,
        sgst: doc.sgst,
        igst: doc.igst,
        tcsAmount: doc.tcsAmount,
        roundoff: doc.roundoff,
        total: doc.total,
        status: doc.status === 'paid' ? 'paid' : doc.status === 'draft' ? 'draft' : 'sent',
        items: doc.items.map((i) => ({
          id: i.id,
          inventoryId: i.inventoryId,
          name: i.name,
          hsnCode: i.hsnCode,
          unit: i.unit,
          quantity: i.quantity,
          rate: i.rate,
          taxPercent: i.taxPercent,
          amount: i.amount,
        })),
        createdAt: doc.createdAt,
      };
      setInvoices([...invoices, legacyInvoice]);
    }

    onSaveDocument(doc, !editingDoc);
    onLogActivity(editingDoc ? 'Edit' : 'Create', doc.docNumber, `${DOC_KIND_META[doc.docKind].shortLabel} for ${doc.partyName} (${formatINR(doc.total)})`);
    setEditorOpen(false);
    toast({ title: `${DOC_KIND_META[docKind].shortLabel} Saved`, description: `${doc.docNumber} · ${formatINR(doc.total, doc.currency)}` });
  };

  const handleQuickPartySave = () => {
    if (!qpName.trim()) return;
    const gstCheck = qpGstin ? validateGSTIN(qpGstin) : null;
    const created: Client = {
      id: crypto.randomUUID(),
      name: qpName.trim(),
      gstin: qpGstin.trim().toUpperCase(),
      phone: qpPhone.trim(),
      address: qpAddress.trim() || (gstCheck?.valid ? gstCheck.stateName : ''),
      type: mode === 'purchase' ? 'vendor' : 'client',
      createdAt: Date.now(),
    };
    setClients([...clients, created]);
    setPartyId(created.id);
    setPartyName(created.name);
    setPartyGstin(created.gstin);
    setPartyPhone(created.phone);
    setPartyAddress(created.address);
    setShippingAddress(created.address);
    setQuickPartyOpen(false);
    setQpName('');
    setQpGstin('');
    setQpPhone('');
    setQpAddress('');
    toast({ title: 'Party Added', description: `${created.name} saved and selected.` });
  };

  // AI Purchase Bill Parser (parses pasted supplier invoice text or CSV lines into a Purchase Bill)
  const handleAiPurchaseParse = () => {
    const raw = aiRawText.trim();
    if (!raw) return;
    const linesArr = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const gstinMatch = raw.match(/\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/i);
    const invNoMatch = raw.match(/(?:inv(?:oice)?\s*(?:no|#|number)?[:\s-]*)([A-Z0-9/-]{3,24})/i);
    const vendorLine = linesArr.find((l) => !/invoice|gstin|date|total|qty|rate/i.test(l) && l.length > 2) || 'Imported Supplier';

    const parsedItems: DocumentLineItem[] = [];
    for (const ln of linesArr) {
      // Match CSV or space/tab rows like: "Steel Rod, 7214, 10, 500, 18" or "Laptop Charger x 2 @ 1200 18%"
      const csvParts = ln.split(',').map((p) => p.trim());
      if (csvParts.length >= 4 && !Number.isNaN(Number(csvParts[2])) && !Number.isNaN(Number(csvParts[3]))) {
        parsedItems.push(
          makeLine({
            name: csvParts[0],
            hsnCode: csvParts[1] || '',
            quantity: Number(csvParts[2]) || 1,
            rate: Number(csvParts[3]) || 0,
            taxPercent: Number(csvParts[4]) || 18,
          }),
        );
        continue;
      }
      const inlineMatch = ln.match(/^(.+?)\s+(?:x|\*)\s*(\d+(?:\.\d+)?)\s*@\s*(\d+(?:\.\d+)?)(?:\s+(\d+)%?)?$/i);
      if (inlineMatch) {
        parsedItems.push(
          makeLine({
            name: inlineMatch[1].trim(),
            quantity: Number(inlineMatch[2]),
            rate: Number(inlineMatch[3]),
            taxPercent: Number(inlineMatch[4] || 18),
          }),
        );
      }
    }

    if (parsedItems.length === 0) {
      const amountMatch = raw.match(/(?:total|amount|rs\.?|₹)\s*[:\-]?\s*(\d+(?:,\d+)*(?:\.\d+)?)/i);
      const amt = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 0;
      parsedItems.push(makeLine({ name: 'Imported Purchase Item', quantity: 1, rate: amt, taxPercent: 18 }));
    }

    setAiImportOpen(false);
    setAiRawText('');
    openNewEditor('purchase_invoice', {
      partyName: vendorLine.slice(0, 80),
      partyGstin: gstinMatch ? gstinMatch[0].toUpperCase() : '',
      poRefNo: invNoMatch ? invNoMatch[1] : '',
      items: parsedItems,
      notes: 'Imported via Smart Purchase Bill Parser',
    });
    toast({ title: 'Purchase Bill Parsed', description: `Extracted ${parsedItems.length} item(s). Review and save.` });
  };

  const modeTitle =
    mode === 'sale'
      ? 'Sale Invoices, Quotations & Sales Docs'
      : mode === 'purchase'
      ? 'Purchase Invoices, Orders & Debit Notes'
      : 'Delivery Challans, Job Work & Packing Lists';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-semibold">{modeTitle}</h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Create, convert, e-invoice, e-way bill, and print across 15+ GST templates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === 'purchase' && canAdd && (
            <Button variant="outline" onClick={() => setAiImportOpen(true)}>
              <Sparkles className="h-4 w-4 mr-2 text-primary" /> AI Purchase Import
            </Button>
          )}
          {canAdd && (
            <Button onClick={() => openNewEditor(allowedKinds[0])}>
              <Plus className="h-4 w-4 mr-2" /> New {DOC_KIND_META[allowedKinds[0]].shortLabel}
            </Button>
          )}
        </div>
      </div>

      {/* Quick doc-type creation strip */}
      <div className="flex flex-wrap gap-1.5 bg-card border rounded-xl p-2">
        <button
          type="button"
          onClick={() => setSelectedKindFilter('ALL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            selectedKindFilter === 'ALL' ? 'bg-primary text-primary-foreground' : 'hover:bg-muted text-muted-foreground'
          }`}
        >
          All ({modeDocs.length})
        </button>
        {allowedKinds.map((k) => {
          const count = modeDocs.filter((d) => d.docKind === k).length;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setSelectedKindFilter(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                selectedKindFilter === k ? 'bg-primary text-primary-foreground' : 'hover:bg-muted text-muted-foreground'
              }`}
            >
              {DOC_KIND_META[k].shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by doc number, party name, or GSTIN..."
            className="pl-9"
          />
        </div>
        <select
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="sent">Unpaid / Sent</option>
          <option value="partial">Partially Paid</option>
          <option value="paid">Paid</option>
          <option value="overdue">Overdue</option>
          <option value="converted">Converted</option>
        </select>
        {canAdd && selectedKindFilter !== 'ALL' && (
          <Button variant="secondary" onClick={() => openNewEditor(selectedKindFilter)}>
            <Plus className="h-4 w-4 mr-1.5" /> Create {DOC_KIND_META[selectedKindFilter].shortLabel}
          </Button>
        )}
      </div>

      {/* Documents Table */}
      <Card>
        <CardContent className="p-0">
          {filteredDocs.length === 0 ? (
            <div className="py-16 text-center px-4">
              <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="font-semibold">No documents yet</p>
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                Create your first {DOC_KIND_META[selectedKindFilter === 'ALL' ? allowedKinds[0] : selectedKindFilter].label.toLowerCase()}.
              </p>
              {canAdd && (
                <Button onClick={() => openNewEditor(selectedKindFilter === 'ALL' ? allowedKinds[0] : selectedKindFilter)}>
                  <Plus className="h-4 w-4 mr-2" /> Create Document
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Doc No &amp; Type</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Party &amp; GSTIN</th>
                    <th className="p-3 text-right">Taxable</th>
                    <th className="p-3 text-right">GST</th>
                    <th className="p-3 text-right">Total</th>
                    <th className="p-3">Status &amp; Compliance</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredDocs.map((doc) => {
                    const meta = DOC_KIND_META[doc.docKind];
                    const gstSum = doc.cgst + doc.sgst + doc.igst;
                    return (
                      <tr key={doc.id} className="hover:bg-muted/30">
                        <td className="p-3">
                          <div className="font-mono font-bold text-primary">{doc.docNumber}</div>
                          <div className="text-xs text-muted-foreground">{meta.shortLabel}</div>
                        </td>
                        <td className="p-3 whitespace-nowrap text-muted-foreground">
                          {new Date(doc.date).toLocaleDateString('en-IN')}
                        </td>
                        <td className="p-3">
                          <div className="font-medium">{doc.partyName}</div>
                          <div className="text-xs font-mono text-muted-foreground">{doc.partyGstin || 'Unregistered'}</div>
                        </td>
                        <td className="p-3 text-right font-mono">{formatINR(doc.subtotal, doc.currency)}</td>
                        <td className="p-3 text-right font-mono text-muted-foreground">{formatINR(gstSum, doc.currency)}</td>
                        <td className="p-3 text-right font-mono font-bold">{formatINR(doc.total, doc.currency)}</td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            <Badge variant={doc.status === 'paid' ? 'default' : doc.status === 'overdue' ? 'destructive' : 'secondary'}>
                              {doc.status}
                            </Badge>
                            {doc.eInvoice?.status === 'generated' && <Badge variant="outline" className="text-credit border-credit/40">IRN</Badge>}
                            {doc.eWayBill?.status === 'generated' && <Badge variant="outline" className="text-primary border-primary/40">EWB</Badge>}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="flex justify-end gap-1 flex-wrap">
                            <Button size="icon" variant="ghost" title="Print / Templates / WhatsApp" onClick={() => setPrintDoc(doc)}>
                              <Printer className="h-4 w-4" />
                            </Button>
                            {meta.affectsGst && (
                              <>
                                <Button size="icon" variant="ghost" title="1-Click E-Invoice (IRN)" onClick={() => setEInvDoc(doc)}>
                                  <QrCode className="h-4 w-4 text-credit" />
                                </Button>
                                <Button size="icon" variant="ghost" title="1-Click E-Way Bill" onClick={() => setEwbDoc(doc)}>
                                  <Truck className="h-4 w-4 text-primary" />
                                </Button>
                              </>
                            )}
                            {canAdd && meta.convertibleTo.length > 0 && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title={`Convert to ${DOC_KIND_META[meta.convertibleTo[0]].shortLabel}`}
                                onClick={() => {
                                  const target = meta.convertibleTo[0];
                                  onLogActivity('Convert', doc.docNumber, `Converted ${meta.shortLabel} to ${DOC_KIND_META[target].shortLabel}`);
                                  openNewEditor(target, {
                                    ...doc,
                                    docNumber: nextDocNumber(target),
                                    convertedFromId: doc.id,
                                  });
                                }}
                              >
                                <ArrowRightLeft className="h-4 w-4" />
                              </Button>
                            )}
                            {canAdd && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Duplicate Document"
                                onClick={() =>
                                  openNewEditor(doc.docKind, {
                                    ...doc,
                                    docNumber: nextDocNumber(doc.docKind),
                                  })
                                }
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                            )}
                            {canEdit && (
                              <Button size="icon" variant="ghost" title="Edit" onClick={() => openEditEditor(doc)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                            )}
                            {canDelete && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Delete"
                                className="text-destructive"
                                onClick={() => {
                                  if (confirm(`Delete ${doc.docNumber}?`)) {
                                    onDeleteDocument(doc.id);
                                    onLogActivity('Delete', doc.docNumber, `Deleted ${meta.shortLabel}`);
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

      {/* Document Editor Dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingDoc ? `Edit ${editingDoc.docNumber}` : `Create ${DOC_KIND_META[docKind].label}`}</DialogTitle>
            <DialogDescription>{DOC_KIND_META[docKind].description}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {creditLimitWarning && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-warning-subtle text-warning text-xs font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {creditLimitWarning}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Document Type</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={docKind}
                  disabled={Boolean(editingDoc)}
                  onChange={(e) => {
                    const k = e.target.value as DocKind;
                    setDocKind(k);
                    if (!editingDoc) setDocNumber(nextDocNumber(k));
                    if (k === 'sez_invoice' || k === 'export_invoice') setSupplyMode('ZERO_RATED');
                    if (k === 'export_invoice') { setCurrency('USD'); setExchangeRate('84'); }
                  }}
                >
                  {allowedKinds.map((k) => (
                    <option key={k} value={k}>{DOC_KIND_META[k].label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Document Number</Label>
                <Input value={docNumber} onChange={(e) => setDocNumber(e.target.value)} className="font-mono" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Due Date</Label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            </div>

            {/* Party selection */}
            <div className="p-4 rounded-xl border bg-muted/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {mode === 'purchase' ? 'Supplier / Vendor Details' : 'Customer / Party Details'}
                </Label>
                <Button type="button" size="sm" variant="outline" onClick={() => setQuickPartyOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> 1-Click Add Party
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Select Saved Party</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={partyId}
                    onChange={(e) => handleSelectParty(e.target.value)}
                  >
                    <option value="">-- Select or Type Below --</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.gstin ? `(${c.gstin})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Party Name *</Label>
                  <Input value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Business / Customer Name" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">GSTIN</Label>
                  <Input
                    value={partyGstin}
                    maxLength={15}
                    onChange={(e) => setPartyGstin(e.target.value.toUpperCase())}
                    placeholder="27ABCDE1234F1Z5"
                    className="font-mono uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Phone</Label>
                  <Input value={partyPhone} onChange={(e) => setPartyPhone(e.target.value)} placeholder="+91 9876543210" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Billing Address</Label>
                  <Input value={partyAddress} onChange={(e) => setPartyAddress(e.target.value)} placeholder="Street, City, State" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Place of Supply</Label>
                  <Input value={placeOfSupply} onChange={(e) => setPlaceOfSupply(e.target.value)} placeholder="27-Maharashtra" />
                </div>
              </div>
            </div>

            {/* Tax, Currency & Price Tier options */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">GST Supply Mode</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  value={supplyMode}
                  onChange={(e) => setSupplyMode(e.target.value as any)}
                >
                  <option value="CGST+SGST">Intra-State (CGST+SGST)</option>
                  <option value="IGST">Inter-State (IGST)</option>
                  <option value="ZERO_RATED">Zero-Rated (SEZ / Export)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tax Pricing</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  value={gstCalcType}
                  onChange={(e) => setGstCalcType(e.target.value as any)}
                >
                  <option value="excluding">Excluding GST</option>
                  <option value="including">Including GST</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Price List Tier</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  value={priceTier}
                  onChange={(e) => setPriceTier(e.target.value)}
                >
                  {suiteSettings.priceListTiers.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Currency</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                >
                  <option value="draft">Draft</option>
                  <option value="sent">Sent / Unpaid</option>
                  <option value="paid">Paid</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>
            </div>

            {(docKind === 'export_invoice' || docKind === 'sez_invoice') && (
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20">
                <div className="space-y-1">
                  <Label className="text-xs">LUT / Bond Number</Label>
                  <Input value={lutNumber} onChange={(e) => setLutNumber(e.target.value)} placeholder="AD270425001234Z" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Exchange Rate (1 {currency} in ₹)</Label>
                  <Input type="number" step="0.01" value={exchangeRate} onChange={(e) => setExchangeRate(e.target.value)} />
                </div>
              </div>
            )}

            {/* Line Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Line Items</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => setLines([...lines, makeLine()])}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Item
                </Button>
              </div>
              <div className="border rounded-xl overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/60 border-b">
                    <tr>
                      <th className="p-2 text-left min-w-[180px]">Product / Description</th>
                      <th className="p-2 text-left w-24">HSN/SAC</th>
                      <th className="p-2 text-left w-24">Batch/S.No</th>
                      <th className="p-2 text-right w-16">Qty</th>
                      <th className="p-2 text-right w-24">Rate</th>
                      <th className="p-2 text-right w-16">Disc%</th>
                      <th className="p-2 text-right w-16">GST%</th>
                      <th className="p-2 text-right w-24">Total</th>
                      <th className="p-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {totals.items.map((line) => (
                      <tr key={line.id}>
                        <td className="p-2 space-y-1">
                          <select
                            className="h-8 w-full rounded border bg-background px-2 text-xs"
                            value={line.inventoryId || ''}
                            onChange={(e) => handleLineInventoryPick(line.id, e.target.value)}
                          >
                            <option value="">-- Pick from Inventory --</option>
                            {inventory.map((inv) => (
                              <option key={inv.id} value={inv.id}>
                                {inv.name} (Stk: {inv.currentStock})
                              </option>
                            ))}
                          </select>
                          <Input
                            className="h-8 text-xs"
                            placeholder="Item or service name *"
                            value={line.name}
                            onChange={(e) =>
                              setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, name: e.target.value } : l)))
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 text-xs font-mono"
                            placeholder="HSN"
                            value={line.hsnCode || ''}
                            onChange={(e) =>
                              setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, hsnCode: e.target.value } : l)))
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 text-xs"
                            placeholder="Batch/Exp"
                            value={line.batchNo || ''}
                            onChange={(e) =>
                              setLines((prev) => prev.map((l) => (l.id === line.id ? { ...l, batchNo: e.target.value } : l)))
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            className="h-8 text-xs text-right"
                            value={line.quantity}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, quantity: Number(e.target.value) } : l)),
                              )
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            className="h-8 text-xs text-right"
                            value={line.rate}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, rate: Number(e.target.value) } : l)),
                              )
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            className="h-8 text-xs text-right"
                            value={line.discountPercent || 0}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, discountPercent: Number(e.target.value) } : l)),
                              )
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            className="h-8 text-xs text-right"
                            value={line.taxPercent}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) => (l.id === line.id ? { ...l, taxPercent: Number(e.target.value) } : l)),
                              )
                            }
                          />
                        </td>
                        <td className="p-2 text-right font-mono font-semibold">{formatINR(line.amount, currency)}</td>
                        <td className="p-2">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() => lines.length > 1 && setLines(lines.filter((l) => l.id !== line.id))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Custom Fields + Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">PO / Reference No</Label>
                    <Input value={poRefNo} onChange={(e) => setPoRefNo(e.target.value)} placeholder="Optional" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Vehicle / LR No</Label>
                    <Input value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} placeholder="MH12AB1234" />
                  </div>
                </div>
                {suiteSettings.customFields
                  .filter((cf) => cf.appliesTo === 'invoice_header')
                  .map((cf) => (
                    <div key={cf.id} className="space-y-1">
                      <Label className="text-xs">{cf.label}</Label>
                      <Input
                        value={customFields[cf.label] || cf.defaultValue || ''}
                        onChange={(e) => setCustomFields({ ...customFields, [cf.label]: e.target.value })}
                      />
                    </div>
                  ))}
                <div className="space-y-1">
                  <Label className="text-xs">Terms &amp; Notes</Label>
                  <textarea
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs min-h-[70px]"
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    placeholder="Payment terms, warranty or delivery notes..."
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl border bg-muted/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Taxable Value</span>
                  <span className="font-mono font-medium">{formatINR(totals.subtotal, currency)}</span>
                </div>
                {totals.cgst > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">CGST</span>
                    <span className="font-mono">{formatINR(totals.cgst, currency)}</span>
                  </div>
                )}
                {totals.sgst > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">SGST</span>
                    <span className="font-mono">{formatINR(totals.sgst, currency)}</span>
                  </div>
                )}
                {totals.igst > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">IGST</span>
                    <span className="font-mono">{formatINR(totals.igst, currency)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">TCS (₹)</span>
                  <Input
                    type="number"
                    className="h-7 w-24 text-right font-mono text-xs"
                    value={tcsAmount}
                    onChange={(e) => setTcsAmount(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={autoRoundoff} onChange={(e) => setAutoRoundoff(e.target.checked)} />
                    Auto Round Off
                  </label>
                  <span className="font-mono">{totals.roundoff.toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t text-lg font-bold">
                  <span>Grand Total</span>
                  <span className="font-mono text-credit">{formatINR(totals.total, currency)}</span>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>
              <CheckCircle2 className="h-4 w-4 mr-2" /> Save {DOC_KIND_META[docKind].shortLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 1-Click Quick Add Party */}
      <Dialog open={quickPartyOpen} onOpenChange={setQuickPartyOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>1-Click Party Creation</DialogTitle>
            <DialogDescription>Enter GSTIN to auto-detect state and add party immediately.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs flex items-center justify-between">
                <span>GSTIN (Optional — Auto-Searches GST Portal)</span>
                {qpSearching && <span className="text-[#00A878] font-medium">Searching...</span>}
              </Label>
              <Input
                value={qpGstin}
                maxLength={15}
                onChange={async (e) => {
                  const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                  setQpGstin(val);
                  if (val.length === 15) {
                    const check = validateGSTIN(val);
                    if (check.valid) {
                      if (!qpAddress) setQpAddress(check.stateName);
                      setQpSearching(true);
                      const goCfg = suiteSettings.goGstConfig;
                      const portal = await lookupGstinPortal(val, {
                        provider: goCfg?.gstLookupProvider,
                        apiKey: goCfg?.gstLookupApiKey,
                        apiSecret: goCfg?.gstLookupApiSecret,
                        customUrl: goCfg?.gstLookupCustomUrl,
                      });
                      setQpSearching(false);
                      if ('found' in portal && portal.found) {
                        if (portal.legalName) setQpName(portal.legalName);
                        if (portal.fullAddress) setQpAddress(portal.fullAddress);
                        toast({ title: 'GST Portal Found', description: `${portal.legalName} (${portal.stateName})` });
                      }
                    }
                  }
                }}
                placeholder="27AAACT2727Q1ZW"
                className="font-mono uppercase"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Party / Business Name *</Label>
              <Input value={qpName} onChange={(e) => setQpName(e.target.value)} placeholder="e.g. Apex Traders Pvt Ltd" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phone</Label>
              <Input value={qpPhone} onChange={(e) => setQpPhone(e.target.value)} placeholder="+91 9876543210" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Billing Address</Label>
              <Input value={qpAddress} onChange={(e) => setQpAddress(e.target.value)} placeholder="City, State" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuickPartyOpen(false)}>Cancel</Button>
            <Button onClick={handleQuickPartySave}>Save &amp; Select</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI Smart Purchase Bill Import Modal */}
      <Dialog open={aiImportOpen} onOpenChange={setAiImportOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> AI Purchase Bill Import
            </DialogTitle>
            <DialogDescription>
              Paste supplier invoice text or upload a CSV/TXT bill export to auto-extract vendor GSTIN, invoice number, items, and GST into a Purchase Bill.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer border border-dashed rounded-lg p-3 hover:bg-muted/40">
              <Upload className="h-4 w-4 text-primary" />
              <span>Upload supplier CSV / TXT bill file (or paste text below)</span>
              <input
                type="file"
                accept=".txt,.csv,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setAiRawText(String(reader.result || ''));
                  reader.readAsText(file);
                }}
              />
            </label>
            <textarea
              className="w-full rounded-lg border border-input bg-background p-3 text-xs font-mono min-h-[160px]"
              value={aiRawText}
              onChange={(e) => setAiRawText(e.target.value)}
              placeholder={`Example:\nBharat Steel Traders\nGSTIN: 27AABCU9603R1ZM\nInvoice No: BST-2026-441\nTMT Steel Bars, 7214, 10, 5200, 18\nBinding Wire, 7217, 5, 850, 18`}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAiImportOpen(false)}>Cancel</Button>
            <Button onClick={handleAiPurchaseParse}>Extract &amp; Create Purchase Bill</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DocumentPrintDialog
        doc={printDoc}
        businessProfile={businessProfile}
        suiteSettings={suiteSettings}
        open={Boolean(printDoc)}
        onOpenChange={(o) => !o && setPrintDoc(null)}
        onPrinted={(d) => onLogActivity('Print', d.docNumber, `Printed ${DOC_KIND_META[d.docKind].shortLabel}`)}
      />

      <EInvoiceModal
        doc={eInvDoc}
        businessProfile={businessProfile}
        open={Boolean(eInvDoc)}
        onOpenChange={(o) => !o && setEInvDoc(null)}
        onSaveEInvoice={(docId, meta: EInvoiceMeta) => {
          const target = documents.find((d) => d.id === docId);
          if (!target) return;
          onSaveDocument({ ...target, eInvoice: meta, updatedAt: Date.now() });
          onLogActivity('Compliance', target.docNumber, `E-Invoice ${meta.status}: ${meta.irn.slice(0, 12)}…`);
          setEInvDoc({ ...target, eInvoice: meta });
        }}
      />

      <EWayBillModal
        doc={ewbDoc}
        businessProfile={businessProfile}
        open={Boolean(ewbDoc)}
        onOpenChange={(o) => !o && setEwbDoc(null)}
        onSaveEWayBill={(docId, meta: EWayBillMeta) => {
          const target = documents.find((d) => d.id === docId);
          if (!target) return;
          onSaveDocument({ ...target, eWayBill: meta, vehicleNo: meta.vehicleNo || target.vehicleNo, updatedAt: Date.now() });
          onLogActivity('Compliance', target.docNumber, `E-Way Bill ${meta.status}: #${meta.ewbNo}`);
          setEwbDoc({ ...target, eWayBill: meta });
        }}
      />
    </div>
  );
}
