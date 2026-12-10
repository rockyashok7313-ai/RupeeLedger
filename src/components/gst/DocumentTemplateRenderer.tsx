import React, { useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, Download, MessageSquare, Mail, PackageCheck } from 'lucide-react';
import type { BusinessDocument, InvoiceTemplateId, SuiteSettings } from '@/lib/gst-suite-types';
import type { BusinessProfile } from '@/lib/types';
import { DOC_KIND_META, INVOICE_TEMPLATES, buildUpiUri, formatINR, numberToIndianWords } from '@/lib/gst-tools';
import { generateQrDataUrl } from '@/lib/qr';

interface Props {
  doc: BusinessDocument | null;
  businessProfile: BusinessProfile;
  suiteSettings: SuiteSettings;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPrinted?: (doc: BusinessDocument) => void;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildDocumentHtml(params: {
  doc: BusinessDocument;
  businessProfile: BusinessProfile;
  suiteSettings: SuiteSettings;
  templateId: InvoiceTemplateId;
  shippingLabelOnly?: boolean;
}): string {
  const { doc, businessProfile, suiteSettings, templateId, shippingLabelOnly } = params;
  const tpl = INVOICE_TEMPLATES.find((t) => t.id === templateId) || INVOICE_TEMPLATES[0];
  const meta = DOC_KIND_META[doc.docKind];
  const accent = tpl.accent;

  if (shippingLabelOnly) {
    return `<!doctype html><html><head><meta charset="utf-8"><title>Shipping Label ${escapeHtml(doc.docNumber)}</title>
    <style>
      body{font-family:Inter,system-ui,sans-serif;margin:0;padding:24px;color:#0f172a;background:#fff}
      .label-box{border:2px dashed #334155;border-radius:12px;padding:24px;max-width:520px;margin:0 auto}
      .tag{display:inline-block;background:${accent};color:#fff;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;text-transform:uppercase;letter-spacing:.06em}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px;border-top:1px solid #e2e8f0;padding-top:16px}
      h2{margin:8px 0 4px;font-size:20px}
      p{margin:2px 0;font-size:13px;line-height:1.45}
      @media print{body{padding:0}.label-box{border:2px solid #000}}
    </style></head><body>
      <div class="label-box">
        <span class="tag">Shipping &amp; Envelope Label</span>
        <p style="margin-top:10px;font-size:12px;color:#64748b">Ref Doc: <strong>${escapeHtml(doc.docNumber)}</strong> · Date: ${new Date(doc.date).toLocaleDateString('en-IN')}</p>
        <div style="margin-top:14px;padding:14px;background:#f8fafc;border-radius:8px;border:1px solid #cbd5e1">
          <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b">DELIVER TO:</p>
          <h2>${escapeHtml(doc.partyName)}</h2>
          <p>${escapeHtml(doc.shippingAddress || doc.partyAddress || 'Address not provided')}</p>
          ${doc.partyPhone ? `<p><strong>Phone:</strong> ${escapeHtml(doc.partyPhone)}</p>` : ''}
          ${doc.partyGstin ? `<p><strong>GSTIN:</strong> ${escapeHtml(doc.partyGstin)}</p>` : ''}
        </div>
        <div class="grid">
          <div>
            <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b">FROM:</p>
            <p><strong>${escapeHtml(businessProfile.companyName || 'Your Business')}</strong></p>
            <p>${escapeHtml(businessProfile.address || '')}</p>
            ${businessProfile.phone ? `<p>Ph: ${escapeHtml(businessProfile.phone)}</p>` : ''}
          </div>
          <div style="text-align:right">
            <p style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b">DISPATCH</p>
            <p>Items: <strong>${doc.items.length}</strong> (Qty ${doc.items.reduce((s, i) => s + i.quantity, 0)})</p>
            ${doc.vehicleNo ? `<p>Vehicle: <strong>${escapeHtml(doc.vehicleNo)}</strong></p>` : ''}
            ${doc.eWayBill?.ewbNo ? `<p>EWB: <strong>${escapeHtml(doc.eWayBill.ewbNo)}</strong></p>` : ''}
          </div>
        </div>
      </div>
    </body></html>`;
  }

  const isThermal = templateId === 'thermal_80mm' || templateId === 'thermal_58mm';
  const upiQrUrl =
    suiteSettings.showUpiQrOnInvoice && suiteSettings.upiId
      ? generateQrDataUrl(
          buildUpiUri({
            pa: suiteSettings.upiId,
            pn: suiteSettings.upiName || businessProfile.companyName || 'Business',
            am: Math.max(0, doc.total - doc.paidAmount),
            tn: `${doc.docNumber}`,
            tr: doc.docNumber,
          }),
          110,
        )
      : '';
  const irnQrUrl =
    doc.eInvoice && doc.eInvoice.status === 'generated'
      ? generateQrDataUrl(doc.eInvoice.qrPayload, 110)
      : '';

  if (isThermal) {
    const widthMm = templateId === 'thermal_58mm' ? '58mm' : '80mm';
    return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(doc.docNumber)}</title>
    <style>
      *{box-sizing:border-box}
      body{font-family:'IBM Plex Mono',monospace,sans-serif;width:${widthMm};margin:0 auto;padding:8px;font-size:11px;color:#000;background:#fff}
      .center{text-align:center}.right{text-align:right}.bold{font-weight:700}
      .line{border-top:1px dashed #000;margin:6px 0}
      table{width:100%;border-collapse:collapse;font-size:10.5px}
      th,td{padding:2px 0;vertical-align:top}
      @media print{@page{size:${widthMm} auto;margin:0}body{padding:4px}}
    </style></head><body>
      <div class="center">
        <div class="bold" style="font-size:13px">${escapeHtml(businessProfile.companyName || 'RupeeLedger Business')}</div>
        ${businessProfile.address ? `<div>${escapeHtml(businessProfile.address)}</div>` : ''}
        ${businessProfile.gstin ? `<div>GSTIN: ${escapeHtml(businessProfile.gstin)}</div>` : ''}
        ${businessProfile.phone ? `<div>Ph: ${escapeHtml(businessProfile.phone)}</div>` : ''}
      </div>
      <div class="line"></div>
      <div class="center bold">${escapeHtml(meta.shortLabel.toUpperCase())}</div>
      <div>No: <b>${escapeHtml(doc.docNumber)}</b></div>
      <div>Date: ${new Date(doc.date).toLocaleDateString('en-IN')}</div>
      <div>Party: ${escapeHtml(doc.partyName)}</div>
      ${doc.partyGstin ? `<div>GSTIN: ${escapeHtml(doc.partyGstin)}</div>` : ''}
      <div class="line"></div>
      <table>
        <thead><tr><th align="left">Item</th><th class="right">Qty</th><th class="right">Amt</th></tr></thead>
        <tbody>
          ${doc.items
            .map(
              (item) => `<tr>
            <td>${escapeHtml(item.name)}<br><small>₹${item.rate.toFixed(2)} + ${item.taxPercent}%</small></td>
            <td class="right">${item.quantity}</td>
            <td class="right">${item.amount.toFixed(2)}</td>
          </tr>`,
            )
            .join('')}
        </tbody>
      </table>
      <div class="line"></div>
      <table>
        <tr><td>Taxable</td><td class="right">${formatINR(doc.subtotal, doc.currency)}</td></tr>
        ${doc.cgst > 0 ? `<tr><td>CGST</td><td class="right">${formatINR(doc.cgst, doc.currency)}</td></tr>` : ''}
        ${doc.sgst > 0 ? `<tr><td>SGST</td><td class="right">${formatINR(doc.sgst, doc.currency)}</td></tr>` : ''}
        ${doc.igst > 0 ? `<tr><td>IGST</td><td class="right">${formatINR(doc.igst, doc.currency)}</td></tr>` : ''}
        ${doc.roundoff !== 0 ? `<tr><td>Round Off</td><td class="right">${doc.roundoff.toFixed(2)}</td></tr>` : ''}
        <tr class="bold" style="font-size:13px"><td>TOTAL</td><td class="right">${formatINR(doc.total, doc.currency)}</td></tr>
      </table>
      ${upiQrUrl ? `<div class="line"></div><div class="center"><img src="${upiQrUrl}" width="92" height="92" alt="UPI QR"><br><small>Scan &amp; Pay: ${escapeHtml(suiteSettings.upiId)}</small></div>` : ''}
      <div class="line"></div>
      <div class="center"><small>Thank you for your business!</small></div>
    </body></html>`;
  }

  // A4 / A5 full GST invoice rendering
  const hsnSummaryMap = new Map<string, { hsn: string; taxable: number; rate: number; cgst: number; sgst: number; igst: number }>();
  for (const it of doc.items) {
    const key = `${it.hsnCode || 'NA'}_${it.taxPercent}`;
    const grossAfterDisc = Math.max(0, it.quantity * it.rate * (1 - (it.discountPercent || 0) / 100));
    const rateSum = (it.taxPercent || 0) + (it.cessPercent || 0);
    const lineTaxable =
      doc.gstCalculationType === 'including' && rateSum > 0
        ? grossAfterDisc / (1 + rateSum / 100)
        : grossAfterDisc;
    const lineTax = doc.supplyMode === 'ZERO_RATED' ? 0 : (lineTaxable * it.taxPercent) / 100;
    const prev = hsnSummaryMap.get(key) || { hsn: it.hsnCode || '-', taxable: 0, rate: it.taxPercent, cgst: 0, sgst: 0, igst: 0 };
    prev.taxable += lineTaxable;
    if (doc.supplyMode === 'IGST') prev.igst += lineTax;
    else if (doc.supplyMode === 'CGST+SGST') {
      prev.cgst += lineTax / 2;
      prev.sgst += lineTax / 2;
    }
    hsnSummaryMap.set(key, prev);
  }

  const isBoxedTally = templateId === 'tally_traditional' || templateId === 'clean_slate';
  const showHsnTable = templateId === 'gst_detailed' || doc.docKind === 'tax_invoice';
  const isZeroRated = doc.docKind === 'sez_invoice' || doc.docKind === 'export_invoice' || doc.supplyMode === 'ZERO_RATED';

  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(doc.docNumber)}</title>
  <style>
    *{box-sizing:border-box}
    body{font-family:'IBM Plex Sans',Inter,system-ui,sans-serif;margin:0;padding:20px;color:#0f172a;background:#f1f5f9;font-size:12px}
    .sheet{background:#fff;max-width:${tpl.size === 'A5' ? '148mm' : '210mm'};margin:0 auto;padding:24px;border-radius:${isBoxedTally ? '0' : '8px'};border:${isBoxedTally ? '1.5px solid #0f172a' : '1px solid #cbd5e1'}}
    .header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding-bottom:14px;border-bottom:2px solid ${accent}}
    .brand{display:flex;gap:12px;align-items:center}
    .brand img{height:52px;width:52px;object-fit:contain;border-radius:6px;border:1px solid #e2e8f0;padding:2px}
    .badge{display:inline-block;background:${accent};color:#fff;font-size:11px;font-weight:700;padding:4px 10px;border-radius:4px;letter-spacing:.05em;text-transform:uppercase}
    .grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
    .box{border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;background:#fafbfc}
    table.items{width:100%;border-collapse:collapse;margin-top:14px}
    table.items th{background:${accent};color:#fff;font-size:11px;text-transform:uppercase;padding:7px 8px;text-align:left}
    table.items td{border-bottom:1px solid #e2e8f0;padding:7px 8px;vertical-align:top}
    .num{text-align:right;font-variant-numeric:tabular-nums}
    .totals-wrap{display:grid;grid-template-columns:1.15fr .85fr;gap:16px;margin-top:14px}
    .totals-table{width:100%;border-collapse:collapse;border:1px solid #cbd5e1}
    .totals-table td{padding:6px 10px;border-bottom:1px solid #e2e8f0}
    .grand{background:${accent};color:#fff;font-weight:700;font-size:14px}
    .qr-row{display:flex;gap:14px;align-items:center;margin-top:10px;padding:10px;border:1px solid #e2e8f0;border-radius:6px}
    .footer{display:flex;justify-content:space-between;align-items:flex-end;margin-top:20px;padding-top:12px;border-top:1px solid #e2e8f0}
    @media print{body{background:#fff;padding:0}.sheet{border:none;border-radius:0;padding:10mm;max-width:none}@page{size:${tpl.size};margin:6mm}}
  </style></head><body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        ${businessProfile.logoBase64 ? `<img src="${businessProfile.logoBase64}" alt="Logo">` : ''}
        <div>
          <div style="font-size:18px;font-weight:800;color:${accent}">${escapeHtml(businessProfile.companyName || 'RupeeLedger Enterprise')}</div>
          ${businessProfile.address ? `<div style="color:#475569;margin-top:2px;max-width:340px">${escapeHtml(businessProfile.address)}</div>` : ''}
          <div style="margin-top:4px;font-size:11px;color:#334155">
            ${businessProfile.gstin ? `<strong>GSTIN:</strong> ${escapeHtml(businessProfile.gstin)} &nbsp;` : ''}
            ${businessProfile.phone ? `<strong>Ph:</strong> ${escapeHtml(businessProfile.phone)}` : ''}
          </div>
        </div>
      </div>
      <div style="text-align:right">
        <span class="badge">${escapeHtml(meta.label)}</span>
        <div style="margin-top:8px;font-size:12px">
          <div><strong>Doc No:</strong> ${escapeHtml(doc.docNumber)}</div>
          <div><strong>Date:</strong> ${new Date(doc.date).toLocaleDateString('en-IN')}</div>
          ${doc.dueDate ? `<div><strong>Due Date:</strong> ${new Date(doc.dueDate).toLocaleDateString('en-IN')}</div>` : ''}
          ${doc.poRefNo ? `<div><strong>PO Ref:</strong> ${escapeHtml(doc.poRefNo)}</div>` : ''}
        </div>
      </div>
    </div>

    ${doc.eInvoice && doc.eInvoice.status === 'generated' ? `
    <div class="qr-row" style="background:#f0fdf4;border-color:#86efac">
      <img src="${irnQrUrl}" width="84" height="84" alt="IRN QR">
      <div style="font-size:11px;line-height:1.45">
        <div style="font-weight:700;color:#166534">E-INVOICE VERIFIED (IRN)</div>
        <div><strong>IRN:</strong> <span style="font-family:monospace">${escapeHtml(doc.eInvoice.irn)}</span></div>
        <div><strong>Ack No:</strong> ${escapeHtml(doc.eInvoice.ackNo)} &nbsp; <strong>Ack Dt:</strong> ${escapeHtml(doc.eInvoice.ackDate)}</div>
      </div>
    </div>` : ''}

    ${isZeroRated ? `<div style="margin-top:10px;padding:8px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;font-size:11px;color:#1e3a8a"><strong>EXPORT / SEZ DECLARATION:</strong> Supply meant for Export / SEZ unit under LUT/Bond (${escapeHtml(doc.lutNumber || suiteSettings.defaultLutNumber || 'LUT Applied')}) without payment of IGST. Currency: ${escapeHtml(doc.currency)} (1 ${escapeHtml(doc.currency)} = ₹${doc.exchangeRate})</div>` : ''}

    <div class="grid2">
      <div class="box">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#64748b">${meta.direction === 'purchase' ? 'Supplier Details' : 'Billed To'}</div>
        <div style="font-weight:700;font-size:14px;margin-top:3px">${escapeHtml(doc.partyName)}</div>
        ${doc.partyAddress ? `<div style="color:#475569;margin-top:2px">${escapeHtml(doc.partyAddress)}</div>` : ''}
        ${doc.partyGstin ? `<div style="margin-top:4px"><strong>GSTIN:</strong> ${escapeHtml(doc.partyGstin)}</div>` : ''}
        ${doc.partyPhone ? `<div><strong>Phone:</strong> ${escapeHtml(doc.partyPhone)}</div>` : ''}
      </div>
      <div class="box">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#64748b">Dispatch &amp; Compliance Info</div>
        <div><strong>Place of Supply:</strong> ${escapeHtml(doc.placeOfSupply || 'Same State')}</div>
        <div><strong>Supply Mode:</strong> ${escapeHtml(doc.supplyMode)}</div>
        ${doc.vehicleNo ? `<div><strong>Vehicle No:</strong> ${escapeHtml(doc.vehicleNo)}</div>` : ''}
        ${doc.eWayBill?.ewbNo ? `<div><strong>E-Way Bill:</strong> ${escapeHtml(doc.eWayBill.ewbNo)} (Valid: ${escapeHtml(doc.eWayBill.validUpto)})</div>` : ''}
        ${doc.customFields ? Object.entries(doc.customFields).map(([k, v]) => v ? `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>` : '').join('') : ''}
      </div>
    </div>

    <table class="items">
      <thead>
        <tr>
          <th style="width:32px">#</th>
          <th>Item &amp; Specifications</th>
          <th style="width:76px">HSN/SAC</th>
          <th class="num" style="width:64px">Qty</th>
          <th class="num" style="width:84px">Rate</th>
          <th class="num" style="width:54px">Disc%</th>
          <th class="num" style="width:54px">GST%</th>
          <th class="num" style="width:96px">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${doc.items
          .map(
            (item, idx) => `<tr>
          <td>${idx + 1}</td>
          <td>
            <strong>${escapeHtml(item.name)}</strong>
            ${item.description ? `<div style="font-size:11px;color:#64748b">${escapeHtml(item.description)}</div>` : ''}
            ${item.batchNo || item.expiryDate || item.size || item.color ? `<div style="font-size:10px;color:#475569">${item.batchNo ? `Batch: ${escapeHtml(item.batchNo)} ` : ''}${item.expiryDate ? `Exp: ${escapeHtml(item.expiryDate)} ` : ''}${item.size ? `Size: ${escapeHtml(item.size)} ` : ''}${item.color ? `Color: ${escapeHtml(item.color)}` : ''}</div>` : ''}
            ${item.serialNumbers?.length ? `<div style="font-size:10px;color:#475569">S/N: ${escapeHtml(item.serialNumbers.join(', '))}</div>` : ''}
          </td>
          <td style="font-family:monospace">${escapeHtml(item.hsnCode || '-')}</td>
          <td class="num">${item.quantity} ${escapeHtml((item.unit || 'NOS').split('-')[0])}</td>
          <td class="num">${formatINR(item.rate, doc.currency)}</td>
          <td class="num">${item.discountPercent || 0}%</td>
          <td class="num">${item.taxPercent}%</td>
          <td class="num"><strong>${formatINR(item.amount, doc.currency)}</strong></td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>

    <div class="totals-wrap">
      <div>
        <div class="box">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#64748b">Amount In Words</div>
          <div style="font-weight:600;margin-top:3px;font-style:italic">${escapeHtml(numberToIndianWords(doc.total))}</div>
        </div>

        ${businessProfile.bankName || upiQrUrl ? `
        <div class="qr-row">
          ${upiQrUrl ? `<img src="${upiQrUrl}" width="84" height="84" alt="UPI QR">` : ''}
          <div style="font-size:11px;line-height:1.45">
            <div style="font-weight:700;color:${accent}">BANK &amp; UPI PAYMENT DETAILS</div>
            ${businessProfile.bankName ? `<div><strong>Bank:</strong> ${escapeHtml(businessProfile.bankName)} · <strong>A/C:</strong> ${escapeHtml(businessProfile.bankAccountNumber || '')}</div><div><strong>IFSC:</strong> ${escapeHtml(businessProfile.bankIfsc || '')}</div>` : ''}
            ${suiteSettings.upiId ? `<div><strong>UPI ID:</strong> ${escapeHtml(suiteSettings.upiId)}</div>` : ''}
          </div>
        </div>` : ''}
      </div>

      <table class="totals-table">
        <tr><td>Taxable Value</td><td class="num"><strong>${formatINR(doc.subtotal, doc.currency)}</strong></td></tr>
        ${doc.discountTotal > 0 ? `<tr><td>Discount</td><td class="num">- ${formatINR(doc.discountTotal, doc.currency)}</td></tr>` : ''}
        ${doc.cgst > 0 ? `<tr><td>CGST</td><td class="num">${formatINR(doc.cgst, doc.currency)}</td></tr>` : ''}
        ${doc.sgst > 0 ? `<tr><td>SGST</td><td class="num">${formatINR(doc.sgst, doc.currency)}</td></tr>` : ''}
        ${doc.igst > 0 ? `<tr><td>IGST</td><td class="num">${formatINR(doc.igst, doc.currency)}</td></tr>` : ''}
        ${doc.cess > 0 ? `<tr><td>Cess</td><td class="num">${formatINR(doc.cess, doc.currency)}</td></tr>` : ''}
        ${doc.tcsAmount > 0 ? `<tr><td>TCS</td><td class="num">${formatINR(doc.tcsAmount, doc.currency)}</td></tr>` : ''}
        ${doc.roundoff !== 0 ? `<tr><td>Round Off</td><td class="num">${doc.roundoff.toFixed(2)}</td></tr>` : ''}
        <tr class="grand"><td>Grand Total</td><td class="num">${formatINR(doc.total, doc.currency)}</td></tr>
        ${doc.paidAmount > 0 ? `<tr><td>Paid</td><td class="num">${formatINR(doc.paidAmount, doc.currency)}</td></tr><tr><td><strong>Balance Due</strong></td><td class="num"><strong>${formatINR(Math.max(0, doc.total - doc.paidAmount), doc.currency)}</strong></td></tr>` : ''}
      </table>
    </div>

    ${showHsnTable && hsnSummaryMap.size > 0 ? `
    <table class="items" style="margin-top:12px">
      <thead><tr><th>HSN/SAC Summary</th><th class="num">Taxable Value</th><th class="num">Rate</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th></tr></thead>
      <tbody>
        ${Array.from(hsnSummaryMap.values())
          .map(
            (h) => `<tr>
          <td style="font-family:monospace">${escapeHtml(h.hsn)}</td>
          <td class="num">${formatINR(h.taxable, doc.currency)}</td>
          <td class="num">${h.rate}%</td>
          <td class="num">${formatINR(h.cgst, doc.currency)}</td>
          <td class="num">${formatINR(h.sgst, doc.currency)}</td>
          <td class="num">${formatINR(h.igst, doc.currency)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>` : ''}

    <div class="footer">
      <div style="max-width:60%;font-size:11px;color:#475569">
        ${doc.terms ? `<strong>Terms &amp; Conditions:</strong><div style="white-space:pre-line;margin-top:2px">${escapeHtml(doc.terms)}</div>` : escapeHtml(businessProfile.printFooter || 'Subject to local jurisdiction.')}
      </div>
      <div style="text-align:center;min-width:170px">
        ${suiteSettings.showSignatureOnInvoice && suiteSettings.signatureBase64 ? `<img src="${suiteSettings.signatureBase64}" alt="Signature" style="max-height:48px;display:block;margin:0 auto 4px">` : '<div style="height:36px"></div>'}
        <div style="border-top:1px solid #475569;padding-top:4px;font-weight:700;font-size:11px">For ${escapeHtml(businessProfile.companyName || 'Authorized Signatory')}</div>
        <div style="font-size:10px;color:#64748b">Authorized Signatory</div>
      </div>
    </div>
  </div>
  </body></html>`;
}

export function DocumentPrintDialog({
  doc,
  businessProfile,
  suiteSettings,
  open,
  onOpenChange,
  onPrinted,
}: Props) {
  const [templateId, setTemplateId] = useState<InvoiceTemplateId>(suiteSettings.defaultTemplate || 'emerald_corporate');
  const [shippingLabelMode, setShippingLabelMode] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const html = useMemo(() => {
    if (!doc) return '';
    return buildDocumentHtml({
      doc,
      businessProfile,
      suiteSettings,
      templateId,
      shippingLabelOnly: shippingLabelMode,
    });
  }, [doc, businessProfile, suiteSettings, templateId, shippingLabelMode]);

  if (!doc) return null;

  const handlePrint = () => {
    iframeRef.current?.contentWindow?.print();
    onPrinted?.(doc);
  };

  const handleWhatsApp = () => {
    const msg = `Hello ${doc.partyName}, please find your ${DOC_KIND_META[doc.docKind].shortLabel} #${doc.docNumber} dated ${new Date(doc.date).toLocaleDateString('en-IN')} for ${formatINR(doc.total, doc.currency)}.${suiteSettings.upiId ? ` Pay via UPI: ${suiteSettings.upiId}` : ''}`;
    const phone = (doc.partyPhone || '').replace(/\D/g, '');
    const url = phone
      ? `https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleEmail = () => {
    const subject = `${DOC_KIND_META[doc.docKind].shortLabel} ${doc.docNumber} from ${businessProfile.companyName}`;
    const body = `Dear ${doc.partyName},\n\nPlease find details of ${DOC_KIND_META[doc.docKind].shortLabel} ${doc.docNumber}.\nAmount: ${formatINR(doc.total, doc.currency)}\n\nRegards,\n${businessProfile.companyName}`;
    window.location.href = `mailto:${doc.partyEmail || ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.docNumber}_${templateId}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center justify-between gap-3">
            <span>Preview &amp; Print — {doc.docNumber}</span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Invoice Template"
                className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
                value={templateId}
                onChange={(e) => {
                  setShippingLabelMode(false);
                  setTemplateId(e.target.value as InvoiceTemplateId);
                }}
              >
                {INVOICE_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.size})
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant={shippingLabelMode ? 'default' : 'outline'}
                onClick={() => setShippingLabelMode(!shippingLabelMode)}
              >
                <PackageCheck className="h-3.5 w-3.5 mr-1.5" /> Shipping Label
              </Button>
              <Button size="sm" variant="outline" onClick={handleWhatsApp}>
                <MessageSquare className="h-3.5 w-3.5 mr-1.5" /> WhatsApp
              </Button>
              <Button size="sm" variant="outline" onClick={handleEmail}>
                <Mail className="h-3.5 w-3.5 mr-1.5" /> Email
              </Button>
              <Button size="sm" variant="outline" onClick={handleDownloadHtml}>
                <Download className="h-3.5 w-3.5 mr-1.5" /> Save HTML
              </Button>
              <Button size="sm" onClick={handlePrint}>
                <Printer className="h-3.5 w-3.5 mr-1.5" /> Print / PDF
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>
        <div className="flex-1 border rounded-lg overflow-hidden bg-muted">
          <iframe
            ref={iframeRef}
            srcDoc={html}
            title={`Document preview ${doc.docNumber}`}
            className="w-full h-full bg-white"
            sandbox="allow-same-origin allow-modals"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
