import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, QrCode, Truck, Download, XCircle, AlertTriangle } from 'lucide-react';
import type { BusinessDocument, EInvoiceMeta, EWayBillMeta } from '@/lib/gst-suite-types';
import type { BusinessProfile } from '@/lib/types';
import { generateQrDataUrl } from '@/lib/qr';
import { downloadTextFile, formatINR, validateGSTIN } from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';

async function sha256Hex(text: string): Promise<string> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // Fallback deterministic 64-char hex if subtle crypto unavailable
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return Math.abs(h).toString(16).padStart(64, 'a').slice(0, 64);
  }
}

interface EInvoiceModalProps {
  doc: BusinessDocument | null;
  businessProfile: BusinessProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveEInvoice: (docId: string, meta: EInvoiceMeta) => void;
}

export function EInvoiceModal({
  doc,
  businessProfile,
  open,
  onOpenChange,
  onSaveEInvoice,
}: EInvoiceModalProps) {
  const [busy, setBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState('Data Entry Mistake');

  if (!doc) return null;

  const sellerGstinOk = validateGSTIN(businessProfile.gstin || '').valid;
  const buyerGstinOk = validateGSTIN(doc.partyGstin || '').valid;
  const missingHsn = doc.items.some((i) => !i.hsnCode?.trim());

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const seed = `${businessProfile.gstin || 'URP'}|${doc.docNumber}|${doc.date}|${doc.total}|${Date.now()}`;
      const irn = await sha256Hex(seed);
      const ackNo = `${Math.floor(110000000000 + Math.random() * 880000000000)}`;
      const ackDate = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const qrPayload = JSON.stringify({
        SellerGstin: businessProfile.gstin || 'UNREGISTERED',
        BuyerGstin: doc.partyGstin || 'URP',
        DocNo: doc.docNumber,
        DocDt: new Date(doc.date).toLocaleDateString('en-IN'),
        TotInvVal: doc.total.toFixed(2),
        Irn: irn.slice(0, 24),
      });
      onSaveEInvoice(doc.id, {
        irn,
        ackNo,
        ackDate,
        qrPayload,
        status: 'generated',
        generatedAt: Date.now(),
      });
      toast({ title: 'E-Invoice Generated', description: `IRN ${irn.slice(0, 16)}… attached to ${doc.docNumber}.` });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = () => {
    if (!doc.eInvoice) return;
    onSaveEInvoice(doc.id, {
      ...doc.eInvoice,
      status: 'cancelled',
      cancelledReason: cancelReason,
    });
    toast({ title: 'E-Invoice Cancelled', description: `IRN cancelled (${cancelReason}).` });
  };

  const handleExportJson = () => {
    const payload = {
      Version: '1.1',
      TranDtls: { TaxSch: 'GST', SupTyp: doc.docKind === 'sez_invoice' ? 'SEZWP' : doc.docKind === 'export_invoice' ? 'EXPWP' : 'B2B' },
      DocDtls: { Typ: 'INV', No: doc.docNumber, Dt: new Date(doc.date).toLocaleDateString('en-GB') },
      SellerDtls: { Gstin: businessProfile.gstin || '', LglNm: businessProfile.companyName, Addr1: businessProfile.address },
      BuyerDtls: { Gstin: doc.partyGstin || 'URP', LglNm: doc.partyName, Pos: (doc.partyGstin || '').slice(0, 2) || '27', Addr1: doc.partyAddress || '' },
      ItemList: doc.items.map((item, idx) => ({
        SlNo: String(idx + 1),
        PrdDesc: item.name,
        HsnCd: item.hsnCode || '998314',
        Qty: item.quantity,
        Unit: (item.unit || 'NOS').split('-')[0],
        UnitPrice: item.rate,
        TotAmt: item.amount,
        GstRt: item.taxPercent,
      })),
      ValDtls: {
        AssVal: doc.subtotal,
        CgstVal: doc.cgst,
        SgstVal: doc.sgst,
        IgstVal: doc.igst,
        TotInvVal: doc.total,
      },
      Irn: doc.eInvoice?.irn,
      AckNo: doc.eInvoice?.ackNo,
      AckDt: doc.eInvoice?.ackDate,
    };
    downloadTextFile(JSON.stringify(payload, null, 2), `einvoice-${doc.docNumber}.json`, 'application/json');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" /> 1-Click E-Invoice (IRN &amp; QR)
          </DialogTitle>
          <DialogDescription>
            Document {doc.docNumber} · {doc.partyName} · {formatINR(doc.total, doc.currency)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className={`p-2.5 rounded-lg border ${sellerGstinOk ? 'bg-credit-subtle/50 border-credit/30' : 'bg-warning-subtle/50 border-warning/30'}`}>
              <p className="font-semibold">Seller GSTIN</p>
              <p className="truncate mt-0.5">{businessProfile.gstin || 'Not set'}</p>
            </div>
            <div className={`p-2.5 rounded-lg border ${buyerGstinOk ? 'bg-credit-subtle/50 border-credit/30' : 'bg-warning-subtle/50 border-warning/30'}`}>
              <p className="font-semibold">Buyer GSTIN</p>
              <p className="truncate mt-0.5">{doc.partyGstin || 'Unregistered'}</p>
            </div>
            <div className={`p-2.5 rounded-lg border ${!missingHsn ? 'bg-credit-subtle/50 border-credit/30' : 'bg-warning-subtle/50 border-warning/30'}`}>
              <p className="font-semibold">HSN / SAC</p>
              <p className="truncate mt-0.5">{missingHsn ? 'Some missing' : 'All present'}</p>
            </div>
          </div>

          {(!sellerGstinOk || !buyerGstinOk || missingHsn) && !doc.eInvoice && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-warning-subtle text-xs text-warning">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                For live IRP portal submission, B2B E-Invoices require valid Seller GSTIN, Buyer GSTIN, and HSN codes. You can still generate an IRP-ready preview &amp; NIC JSON below.
              </span>
            </div>
          )}

          {doc.eInvoice ? (
            <div className="rounded-xl border p-4 bg-muted/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-1.5 text-sm">
                  {doc.eInvoice.status === 'generated' ? (
                    <CheckCircle2 className="h-4 w-4 text-credit" />
                  ) : (
                    <XCircle className="h-4 w-4 text-destructive" />
                  )}
                  E-Invoice {doc.eInvoice.status === 'generated' ? 'Active' : 'Cancelled'}
                </span>
                <Badge variant={doc.eInvoice.status === 'generated' ? 'default' : 'destructive'}>
                  Ack #{doc.eInvoice.ackNo}
                </Badge>
              </div>
              <div className="flex flex-col sm:flex-row gap-4 items-center">
                <img
                  src={generateQrDataUrl(doc.eInvoice.qrPayload, 128)}
                  alt="E-Invoice IRN QR"
                  className="h-28 w-28 border rounded-lg bg-white p-1 shrink-0"
                />
                <div className="space-y-1.5 text-xs min-w-0 flex-1">
                  <p className="text-muted-foreground">IRN (64-char Invoice Reference Number)</p>
                  <p className="font-mono break-all bg-card p-2 rounded border text-[11px]">{doc.eInvoice.irn}</p>
                  <p className="text-muted-foreground">Ack Date: {doc.eInvoice.ackDate}</p>
                  {doc.eInvoice.cancelledReason && (
                    <p className="text-destructive font-medium">Cancelled: {doc.eInvoice.cancelledReason}</p>
                  )}
                </div>
              </div>

              {doc.eInvoice.status === 'generated' && (
                <div className="flex flex-wrap gap-2 pt-2 border-t items-center justify-between">
                  <div className="flex gap-2 items-center">
                    <select
                      className="h-8 rounded border bg-background px-2 text-xs"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    >
                      <option value="Duplicate">Duplicate</option>
                      <option value="Data Entry Mistake">Data Entry Mistake</option>
                      <option value="Order Cancelled">Order Cancelled</option>
                    </select>
                    <Button size="sm" variant="destructive" onClick={handleCancel}>
                      Cancel IRN
                    </Button>
                  </div>
                  <Button size="sm" variant="outline" onClick={handleExportJson}>
                    <Download className="h-3.5 w-3.5 mr-1.5" /> Download NIC JSON
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-6 border border-dashed rounded-xl">
              <QrCode className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm font-medium">Ready to generate E-Invoice IRN &amp; Signed QR</p>
              <p className="text-xs text-muted-foreground mt-1">
                Attaches IRN, Ack No, and scannable QR code onto all printed &amp; PDF invoice templates.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {!doc.eInvoice && (
            <Button onClick={handleGenerate} disabled={busy}>
              {busy ? 'Generating…' : 'Generate E-Invoice Now'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EWayBillModalProps {
  doc: BusinessDocument | null;
  businessProfile: BusinessProfile;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveEWayBill: (docId: string, meta: EWayBillMeta) => void;
}

export function EWayBillModal({
  doc,
  businessProfile,
  open,
  onOpenChange,
  onSaveEWayBill,
}: EWayBillModalProps) {
  const [transporterId, setTransporterId] = useState(doc?.eWayBill?.transporterId || '');
  const [transporterName, setTransporterName] = useState(doc?.eWayBill?.transporterName || '');
  const [vehicleNo, setVehicleNo] = useState(doc?.eWayBill?.vehicleNo || doc?.vehicleNo || '');
  const [distanceKm, setDistanceKm] = useState(String(doc?.eWayBill?.distanceKm || 120));
  const [mode, setMode] = useState<EWayBillMeta['mode']>(doc?.eWayBill?.mode || 'Road');

  if (!doc) return null;

  const handleGenerate = () => {
    const ewbNo = `3${Math.floor(10000000000 + Math.random() * 89999999999)}`;
    const dist = Math.max(1, Number(distanceKm) || 50);
    const daysValid = Math.max(1, Math.ceil(dist / 200));
    const validDate = new Date(Date.now() + daysValid * 86400000);
    onSaveEWayBill(doc.id, {
      ewbNo,
      validUpto: validDate.toLocaleString('en-IN'),
      transporterId: transporterId.toUpperCase(),
      transporterName,
      vehicleNo: vehicleNo.toUpperCase(),
      distanceKm: dist,
      mode,
      supplyType: doc.docKind === 'purchase_invoice' ? 'Inward' : 'Outward',
      status: 'generated',
      generatedAt: Date.now(),
    });
    toast({ title: 'E-Way Bill Generated', description: `EWB #${ewbNo} valid for ${daysValid} day(s).` });
  };

  const handleExportEwbJson = () => {
    const payload = {
      version: '1.0.0421',
      billLists: [
        {
          supplyType: doc.docKind === 'purchase_invoice' ? 'I' : 'O',
          subSupplyType: '1',
          docType: doc.docKind === 'delivery_challan' ? 'CHL' : 'INV',
          docNo: doc.docNumber,
          docDate: new Date(doc.date).toLocaleDateString('en-GB'),
          fromGstin: businessProfile.gstin || 'URP',
          fromTrdName: businessProfile.companyName || '',
          fromAddr1: businessProfile.address || '',
          toGstin: doc.partyGstin || 'URP',
          toTrdName: doc.partyName,
          toAddr1: doc.partyAddress || '',
          totalValue: doc.subtotal,
          cgstValue: doc.cgst,
          sgstValue: doc.sgst,
          igstValue: doc.igst,
          totInvValue: doc.total,
          transMode: mode === 'Road' ? '1' : mode === 'Rail' ? '2' : mode === 'Air' ? '3' : '4',
          transDistance: String(Number(distanceKm) || 50),
          transporterName,
          transporterId,
          vehicleNo: vehicleNo.toUpperCase(),
          itemList: doc.items.map((item) => ({
            productName: item.name,
            hsnCode: item.hsnCode || '998314',
            quantity: item.quantity,
            qtyUnit: (item.unit || 'NOS').split('-')[0],
            taxableAmount: item.amount,
            cgstRate: doc.supplyMode === 'CGST+SGST' ? item.taxPercent / 2 : 0,
            sgstRate: doc.supplyMode === 'CGST+SGST' ? item.taxPercent / 2 : 0,
            igstRate: doc.supplyMode === 'IGST' ? item.taxPercent : 0,
          })),
        },
      ],
    };
    downloadTextFile(JSON.stringify(payload, null, 2), `eway-bill-${doc.docNumber}.json`, 'application/json');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" /> 1-Click E-Way Bill Generator
          </DialogTitle>
          <DialogDescription>
            {doc.docNumber} · Value {formatINR(doc.total, doc.currency)} {doc.total >= 50000 ? '(Mandatory ≥ ₹50,000)' : '(Optional < ₹50,000)'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {doc.eWayBill && (
            <div className="rounded-xl border p-4 bg-muted/30 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-muted-foreground">E-Way Bill Number</p>
                <p className="text-lg font-mono font-bold text-primary">{doc.eWayBill.ewbNo}</p>
                <p className="text-xs text-muted-foreground">Valid Upto: {doc.eWayBill.validUpto}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge variant={doc.eWayBill.status === 'generated' ? 'default' : 'destructive'}>
                  {doc.eWayBill.status.toUpperCase()}
                </Badge>
                {doc.eWayBill.status === 'generated' && (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => onSaveEWayBill(doc.id, { ...doc.eWayBill!, status: 'cancelled' })}
                  >
                    Cancel EWB
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Transport Mode</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={mode}
                onChange={(e) => setMode(e.target.value as EWayBillMeta['mode'])}
              >
                <option value="Road">Road</option>
                <option value="Rail">Rail</option>
                <option value="Air">Air</option>
                <option value="Ship">Ship</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Approx. Distance (km)</Label>
              <Input type="number" min="1" value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Vehicle Number</Label>
              <Input
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                placeholder="MH12AB1234"
                className="uppercase font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Transporter GSTIN / ID</Label>
              <Input
                value={transporterId}
                onChange={(e) => setTransporterId(e.target.value.toUpperCase())}
                placeholder="27AAACT1234A1Z5"
                className="uppercase font-mono"
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label className="text-xs">Transporter Name</Label>
              <Input value={transporterName} onChange={(e) => setTransporterName(e.target.value)} placeholder="e.g. VRL Logistics / BlueDart" />
            </div>
          </div>
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportEwbJson}>
            <Download className="h-4 w-4 mr-2" /> Export EWB JSON
          </Button>
          <Button onClick={handleGenerate}>
            {doc.eWayBill ? 'Regenerate E-Way Bill' : 'Generate E-Way Bill'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
