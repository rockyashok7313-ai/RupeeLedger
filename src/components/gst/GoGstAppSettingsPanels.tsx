import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ChevronDown, ChevronRight, Plus, Save, Trash2 } from 'lucide-react';
import type {
  BankAccountEntry,
  GoGstFullConfig,
  InvoiceTemplateId,
  SuiteSettings,
} from '@/lib/gst-suite-types';
import type { BusinessProfile } from '@/lib/types';
import { GO_GST_DOC_LABELS } from '@/lib/gst-suite-store';
import { INVOICE_TEMPLATES } from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';

export type AppSettingTabId =
  | 'general_options'
  | 'product_stock_options'
  | 'print_template'
  | 'print_options'
  | 'bank_details'
  | 'document_options'
  | 'terms_condition'
  | 'shipping_envelope'
  | 'translation_options'
  | 'email_whatsapp_templates'
  | 'payment_reminder'
  | 'custom_header';

interface Props {
  activeTab: AppSettingTabId;
  cfg: GoGstFullConfig;
  setCfg: (patch: Partial<GoGstFullConfig>) => void;
  suiteSettings: SuiteSettings;
  onUpdateSuiteSettings: (s: SuiteSettings) => void;
  businessProfile: BusinessProfile;
  setBusinessProfile: (p: BusinessProfile) => void;
}

const PRINT_TEMPLATES_21 = [
  ...Array.from({ length: 13 }, (_, i) => `Template - ${i + 1}`),
  'Template A5',
  'Template A5 - 2',
  'Template A5 - 3',
  'Template A5 - 4',
  'Template A5 - 5',
  'Thermal Template 1',
  'Thermal Template 2',
  'Thermal Template 3',
];

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 py-2 border-b border-border/50 last:border-0 cursor-pointer text-sm">
      <div>
        <div className="font-medium text-foreground">{label}</div>
        {hint && <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 mt-1 accent-[#00A878] shrink-0"
      />
    </label>
  );
}

export function GoGstAppSettingsPanels({
  activeTab,
  cfg,
  setCfg,
  suiteSettings,
  onUpdateSuiteSettings,
  businessProfile,
  setBusinessProfile,
}: Props) {
  const [openAccordion, setOpenAccordion] = useState<string>('Sale Invoice');
  const [newPayType, setNewPayType] = useState('');
  const [termsTab, setTermsTab] = useState<'Tax Invoice' | 'Export Invoice'>('Tax Invoice');

  const notifySaved = (label: string) =>
    toast({ title: 'Settings Saved', description: `${label} updated.` });

  const updateDocCfg = (docType: string, patch: Partial<GoGstFullConfig['docConfigs'][string]>) => {
    setCfg({
      docConfigs: {
        ...cfg.docConfigs,
        [docType]: { ...(cfg.docConfigs[docType] || { docType, prefix: 'DOC', postfix: '' }), ...patch },
      },
    });
  };

  if (activeTab === 'general_options') {
    return (
      <div className="space-y-5">
        <Card>
          <CardHeader><CardTitle className="text-base">Logo and Signature Setting</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <Label>Logo (Max 400 × 200 .jpg/.png)</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => setBusinessProfile({ ...businessProfile, logoBase64: String(r.result || '') });
                  r.readAsDataURL(f);
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Signature Image (Max 540 × 150)</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => onUpdateSuiteSettings({ ...suiteSettings, signatureBase64: String(r.result || '') });
                  r.readAsDataURL(f);
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Invoice Background Image (Max 1400 × 1400)</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => setCfg({ invoiceBackgroundBase64: String(r.result || '') });
                  r.readAsDataURL(f);
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Invoice Footer Image (Max 1400 × 300)</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => setCfg({ invoiceFooterBase64: String(r.result || '') });
                  r.readAsDataURL(f);
                }}
              />
            </div>
            <div className="md:col-span-2">
              <ToggleRow
                label="Enable signature image on printed invoices"
                checked={suiteSettings.showSignatureOnInvoice}
                onChange={(v) => onUpdateSuiteSettings({ ...suiteSettings, showSignatureOnInvoice: v })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">General Setting</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <ToggleRow label="Enable rounding of grand total in invoice" checked={cfg.enableRounding} onChange={(v) => setCfg({ enableRounding: v })} />
            <ToggleRow label="Show Last Selling Price & Purchase History" checked={cfg.showLastSellingPrice} onChange={(v) => setCfg({ showLastSellingPrice: v })} />
            <ToggleRow label="Auto Apply Last Selling Price based on Customer & Product" checked={cfg.autoApplyLastSellingPrice} onChange={(v) => setCfg({ autoApplyLastSellingPrice: v })} />
            <ToggleRow label="Update product quantity and keep price fixed on total amount change" checked={cfg.updateQtyKeepPriceOnTotal} onChange={(v) => setCfg({ updateQtyKeepPriceOnTotal: v })} />
            <ToggleRow label="Calculate unit price with higher decimal places to match exact item total" checked={cfg.highPrecisionUnitPrice} onChange={(v) => setCfg({ highPrecisionUnitPrice: v })} />
            <ToggleRow label="Enable note for each product in invoice" checked={cfg.enableProductNote} onChange={(v) => setCfg({ enableProductNote: v })} />
            <ToggleRow label="Show Export Shipping Detail section for all documents" checked={cfg.showExportShippingAll} onChange={(v) => setCfg({ showExportShippingAll: v })} />
            <ToggleRow label="Show added expense title as suggestions while entering expense" checked={cfg.suggestExpenseTitles} onChange={(v) => setCfg({ suggestExpenseTitles: v })} />
            <ToggleRow label="Validate HSN codes in invoice" checked={cfg.validateHsn} onChange={(v) => setCfg({ validateHsn: v })} />
            <ToggleRow label="Show alert when reverse charge is applied" checked={cfg.alertReverseCharge} onChange={(v) => setCfg({ alertReverseCharge: v })} />
            <ToggleRow label="Show alert when generating invoice with past-future date" checked={cfg.alertPastFutureDate} onChange={(v) => setCfg({ alertPastFutureDate: v })} />
            <ToggleRow label="Enable audit trail logs" checked={cfg.enableAuditTrail} onChange={(v) => setCfg({ enableAuditTrail: v })} />
            <ToggleRow label="Allow create invoice in other currency" checked={cfg.allowOtherCurrency} onChange={(v) => setCfg({ allowOtherCurrency: v })} />
            <ToggleRow label="Enable payment term option for all documents" checked={cfg.enablePaymentTermsAll} onChange={(v) => setCfg({ enablePaymentTermsAll: v })} />
            <ToggleRow label="Search Products by Any Word (while creating documents)" checked={cfg.searchProductAnyWord} onChange={(v) => setCfg({ searchProductAnyWord: v })} />
            <ToggleRow label="Enable Sticky Notes" checked={cfg.enableStickyNotes} onChange={(v) => setCfg({ enableStickyNotes: v })} />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="space-y-1">
                <Label className="text-xs">Record per page</Label>
                <select className="flex h-9 w-full rounded-md border bg-background px-2 text-xs" value={cfg.recordsPerPage} onChange={(e) => setCfg({ recordsPerPage: Number(e.target.value) })}>
                  {[20, 40, 60, 80, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Date Format</Label>
                <select className="flex h-9 w-full rounded-md border bg-background px-2 text-xs" value={cfg.dateFormat} onChange={(e) => setCfg({ dateFormat: e.target.value as any })}>
                  <option value="d-M-y">d-M-y (10-Dec-26)</option>
                  <option value="d-m-y">d-m-y (10-12-26)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Round Off Value</Label>
                <select className="flex h-9 w-full rounded-md border bg-background px-2 text-xs" value={cfg.roundingMode} onChange={(e) => setCfg({ roundingMode: e.target.value as any })}>
                  <option value="Default">Default (Nearest)</option>
                  <option value="Round Down">Round Down (Lower Value)</option>
                  <option value="Round Up">Round Up (Higher Value)</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Download File Format (Tags: {'{{doc-type}}'}, {'{{doc-id}}'}, {'{{doc-date}}'}, {'{{company-name}}'})</Label>
              <Input value={cfg.fileNameFormat} onChange={(e) => setCfg({ fileNameFormat: e.target.value })} className="font-mono text-xs" />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Discount Setting</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <ToggleRow label="Show discount field in invoice" checked={cfg.showDiscountField} onChange={(v) => setCfg({ showDiscountField: v })} />
              <ToggleRow label="Calculate discount per each Item" checked={cfg.calcDiscountPerItem} onChange={(v) => setCfg({ calcDiscountPerItem: v })} />
              <ToggleRow label="Show discount column on all documents" checked={cfg.showDiscountColAlways} onChange={(v) => setCfg({ showDiscountColAlways: v })} />
              <ToggleRow label="Show general discount on all document" checked={cfg.showGeneralDiscount} onChange={(v) => setCfg({ showGeneralDiscount: v })} />
              <ToggleRow label="Show Amount adjustment field" checked={cfg.showAmountAdjustment} onChange={(v) => setCfg({ showAmountAdjustment: v })} />
              <ToggleRow label="Show Total discount on all document" checked={cfg.showTotalDiscount} onChange={(v) => setCfg({ showTotalDiscount: v })} />
              <div className="grid grid-cols-2 gap-2 pt-2">
                <div className="space-y-1">
                  <Label className="text-xs">Default discount</Label>
                  <select className="flex h-9 w-full rounded-md border bg-background px-2 text-xs" value={cfg.defaultDiscountType} onChange={(e) => setCfg({ defaultDiscountType: e.target.value as any })}>
                    <option value="Percentage">Percentage (%)</option>
                    <option value="Rupee">Rupee (₹)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Apply adjustment on</Label>
                  <select className="flex h-9 w-full rounded-md border bg-background px-2 text-xs" value={cfg.applyAdjustmentOn} onChange={(e) => setCfg({ applyAdjustmentOn: e.target.value as any })}>
                    <option value="Amount After Tax">Amount After Tax</option>
                    <option value="Amount Taxable">Amount Taxable</option>
                  </select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Numbering &amp; Bill of Supply Setting</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><Label className="text-xs">Quantity decimals</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.qtyDecimals} onChange={(e) => setCfg({ qtyDecimals: Number(e.target.value) })}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></div>
                <div><Label className="text-xs">Price decimals</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.priceDecimals} onChange={(e) => setCfg({ priceDecimals: Number(e.target.value) })}>{[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></div>
                <div><Label className="text-xs">Taxable total decimals</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.taxableDecimals} onChange={(e) => setCfg({ taxableDecimals: Number(e.target.value) })}>{[2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></div>
                <div><Label className="text-xs">GST decimals</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.gstDecimals} onChange={(e) => setCfg({ gstDecimals: Number(e.target.value) })}>{[0, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bill of supply title</Label>
                <Input value={cfg.billOfSupplyTitle} onChange={(e) => setCfg({ billOfSupplyTitle: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bill of supply declaration</Label>
                <textarea className="w-full rounded-md border bg-background p-2 text-xs min-h-[60px]" value={cfg.billOfSupplyDeclaration} onChange={(e) => setCfg({ billOfSupplyDeclaration: e.target.value })} />
              </div>
              <ToggleRow label="Auto-map fields during document conversion" checked={cfg.autoMapDocConversion} onChange={(v) => setCfg({ autoMapDocConversion: v })} />
            </CardContent>
          </Card>
        </div>

        <Button onClick={() => notifySaved('General Options')} className="bg-[#00A878] hover:bg-[#059669] text-white">
          <Save className="h-4 w-4 mr-2" /> Save General Options
        </Button>
      </div>
    );
  }

  if (activeTab === 'product_stock_options') {
    return (
      <div className="space-y-5">
        <Card>
          <CardHeader><CardTitle className="text-base">Stock Options</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <ToggleRow label="Allow to create sales invoices even if stock is not available" checked={cfg.allowOversell} onChange={(v) => setCfg({ allowOversell: v })} />
            <ToggleRow label="Hide out of stock products from product list when creating document" checked={cfg.hideOutOfStockProducts} onChange={(v) => setCfg({ hideOutOfStockProducts: v })} />
            <ToggleRow label="Hide out of stock batch from batch list when creating document" checked={cfg.hideOutOfStockBatches} onChange={(v) => setCfg({ hideOutOfStockBatches: v })} />
            <ToggleRow label="Restrict new product creation while adding items" checked={cfg.restrictNewProductInDoc} onChange={(v) => setCfg({ restrictNewProductInDoc: v })} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Serial Number &amp; Batch Setting</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Serial Number Field Name</Label>
                <Input value={cfg.serialFieldName} onChange={(e) => setCfg({ serialFieldName: e.target.value })} />
              </div>
              <div className="pt-4">
                <ToggleRow label="Enable Strict Serial Number Mode" checked={cfg.serialStrictMode} onChange={(v) => setCfg({ serialStrictMode: v })} />
              </div>
            </div>

            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-b">
                  <tr><th className="p-2.5 text-left">Field Name</th><th className="p-2.5 text-left">Type</th><th className="p-2.5 text-center">Status</th><th className="p-2.5 text-center">Required</th><th className="p-2.5 text-center">Print</th></tr>
                </thead>
                <tbody className="divide-y">
                  {cfg.batchFields.map((bf, idx) => (
                    <tr key={bf.field}>
                      <td className="p-2.5 font-medium">{bf.label}</td>
                      <td className="p-2.5">{bf.type}</td>
                      {(['status', 'required', 'print'] as const).map((k) => (
                        <td key={k} className="p-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={bf[k]}
                            onChange={(e) =>
                              setCfg({
                                batchFields: cfg.batchFields.map((x, i) => (i === idx ? { ...x, [k]: e.target.checked } : x)),
                              })
                            }
                            className="h-4 w-4 accent-[#00A878]"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t">
              <div className="space-y-1">
                <Label className="text-xs">Min. Barcode Scan Length</Label>
                <select className="flex h-9 w-full rounded-md border bg-background px-2 text-xs" value={cfg.minBarcodeLength} onChange={(e) => setCfg({ minBarcodeLength: Number(e.target.value) })}>
                  {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} characters</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Focus After Barcode Scan</Label>
                <select className="flex h-9 w-full rounded-md border bg-background px-2 text-xs" value={cfg.focusAfterBarcodeScan} onChange={(e) => setCfg({ focusAfterBarcodeScan: e.target.value as any })}>
                  <option value="Next Row">Next Row</option>
                  <option value="Price">Price</option>
                  <option value="Quantity">Quantity</option>
                </select>
              </div>
              <ToggleRow label="Always Add New Row on Scan" checked={cfg.alwaysNewRowOnScan} onChange={(v) => setCfg({ alwaysNewRowOnScan: v })} />
              <ToggleRow label="Auto-Generate Barcode for new products" checked={cfg.autoGenerateBarcode} onChange={(v) => setCfg({ autoGenerateBarcode: v })} />
            </div>
          </CardContent>
        </Card>

        <Button onClick={() => notifySaved('Product & Stock Options')} className="bg-[#00A878] hover:bg-[#059669] text-white">
          <Save className="h-4 w-4 mr-2" /> Save Product &amp; Stock Options
        </Button>
      </div>
    );
  }

  if (activeTab === 'print_template') {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Print Template Configuration (17 Document Types)</CardTitle>
            <CardDescription>Choose Header Type, Print Template (21 layouts), Print Size &amp; Orientation per document</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="p-3 rounded-lg border bg-muted/30 flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold">Default Preview Template Engine:</span>
              <select
                className="h-9 rounded-md border bg-background px-2 text-xs"
                value={suiteSettings.defaultTemplate}
                onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, defaultTemplate: e.target.value as InvoiceTemplateId })}
              >
                {INVOICE_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.size})</option>)}
              </select>
            </div>
            {GO_GST_DOC_LABELS.map((docLabel) => {
              const dc = cfg.docConfigs[docLabel] || { docType: docLabel, prefix: 'DOC', postfix: '' };
              const isOpen = openAccordion === docLabel;
              return (
                <div key={docLabel} className="border rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(isOpen ? '' : docLabel)}
                    className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/40 text-sm font-semibold text-left"
                  >
                    <span>{docLabel}</span>
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  {isOpen && (
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                      <div className="space-y-1">
                        <Label className="text-xs">Header Type</Label>
                        <select className="flex h-9 w-full rounded-md border bg-background px-2" value={dc.headerType || 'Default'} onChange={(e) => updateDocCfg(docLabel, { headerType: e.target.value as any })}>
                          <option value="Default">Default</option>
                          <option value="Designed">Designed</option>
                          <option value="Letterpad">Letterpad</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Print Template</Label>
                        <select className="flex h-9 w-full rounded-md border bg-background px-2" value={dc.templateName || 'Template - 1'} onChange={(e) => updateDocCfg(docLabel, { templateName: e.target.value })}>
                          {PRINT_TEMPLATES_21.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Print Size</Label>
                        <select className="flex h-9 w-full rounded-md border bg-background px-2" value={dc.printSize || 'A4'} onChange={(e) => updateDocCfg(docLabel, { printSize: e.target.value as any })}>
                          <option value="A4">A4</option>
                          <option value="A5">A5</option>
                          <option value="A3">A3</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Orientation</Label>
                        <select className="flex h-9 w-full rounded-md border bg-background px-2" value={dc.printOrientation || 'Portrait'} onChange={(e) => updateDocCfg(docLabel, { printOrientation: e.target.value as any })}>
                          <option value="Portrait">Portrait</option>
                          <option value="Landscape">Landscape</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
        <Button onClick={() => notifySaved('Print Templates')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Print Templates</Button>
      </div>
    );
  }

  if (activeTab === 'print_options') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Header &amp; Customer Print Setting</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <ToggleRow label="Hide dispatch from" checked={cfg.hideDispatchFrom} onChange={(v) => setCfg({ hideDispatchFrom: v })} />
              <ToggleRow label="Hide contact detail in invoice header" checked={cfg.hideContactInHeader} onChange={(v) => setCfg({ hideContactInHeader: v })} />
              <ToggleRow label="Show PAN number on invoice" checked={cfg.showPanOnInvoice} onChange={(v) => setCfg({ showPanOnInvoice: v })} />
              <ToggleRow label="Show exporter details on invoice" checked={cfg.showExporterDetails} onChange={(v) => setCfg({ showExporterDetails: v })} />
              <ToggleRow label="Show Staff Details in Document Header" checked={cfg.showStaffInHeader} onChange={(v) => setCfg({ showStaffInHeader: v })} />
              <ToggleRow label="Show contact person on invoice" checked={cfg.showContactPerson} onChange={(v) => setCfg({ showContactPerson: v })} />
              <ToggleRow label="Show payment received on invoice" checked={cfg.showPaymentReceived} onChange={(v) => setCfg({ showPaymentReceived: v })} />
              <ToggleRow label="Show total outstanding amount on invoice" checked={cfg.showTotalOutstanding} onChange={(v) => setCfg({ showTotalOutstanding: v })} />
              <ToggleRow label="Show state in customer detail on invoice" checked={cfg.showStateInCustomer} onChange={(v) => setCfg({ showStateInCustomer: v })} />
              <ToggleRow label="Print ship to details for all documents" checked={cfg.printShipToAll} onChange={(v) => setCfg({ printShipToAll: v })} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Product, Footer &amp; Styling Setting</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <ToggleRow label="Show UOM in different column on invoice" checked={cfg.showUomColumn} onChange={(v) => setCfg({ showUomColumn: v })} />
              <ToggleRow label="Show round off value in invoice" checked={cfg.showRoundOffOnInvoice} onChange={(v) => setCfg({ showRoundOffOnInvoice: v })} />
              <ToggleRow label="Show page number on document (Page 1 of 1)" checked={cfg.showPageNumber} onChange={(v) => setCfg({ showPageNumber: v })} />
              <ToggleRow label="Show HSN summary in all templates" checked={cfg.showHsnSummaryAll} onChange={(v) => setCfg({ showHsnSummaryAll: v })} />
              <ToggleRow label="Show subtotal & discount on invoice" checked={cfg.showSubtotalDiscount} onChange={(v) => setCfg({ showSubtotalDiscount: v })} />
              <ToggleRow label="Show customer signature box" checked={cfg.showCustomerSignatureBox} onChange={(v) => setCfg({ showCustomerSignatureBox: v })} />
              <ToggleRow label="Print invoice in Black & White" checked={cfg.printBlackAndWhite} onChange={(v) => setCfg({ printBlackAndWhite: v })} />
              <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                <div><Label className="text-xs">Border Color</Label><Input type="color" value={cfg.invoiceBorderColor} onChange={(e) => setCfg({ invoiceBorderColor: e.target.value })} className="h-9 p-1" /></div>
                <div><Label className="text-xs">Bg Color</Label><Input type="color" value={cfg.invoiceBgColor} onChange={(e) => setCfg({ invoiceBgColor: e.target.value })} className="h-9 p-1" /></div>
                <div><Label className="text-xs">Font Family</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.fontFamily} onChange={(e) => setCfg({ fontFamily: e.target.value })}><option>Roboto</option><option>Poppins</option><option>Open Sans</option><option>Noto Sans</option><option>Tinos</option></select></div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div><Label className="text-xs">HSN Summary Option</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.hsnSummaryOption} onChange={(e) => setCfg({ hsnSummaryOption: e.target.value as any })}><option value="GST">GST</option><option value="GST + UOM">GST + UOM</option><option value="GST + HSN">GST + HSN</option></select></div>
                <div><Label className="text-xs">Letterpad Header Size (px)</Label><Input type="number" min={60} max={250} step={5} value={cfg.letterpadHeaderSize} onChange={(e) => setCfg({ letterpadHeaderSize: Number(e.target.value) })} /></div>
              </div>
            </CardContent>
          </Card>
        </div>
        <Button onClick={() => notifySaved('Print Options')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Print Options</Button>
      </div>
    );
  }

  if (activeTab === 'bank_details') {
    const banks: BankAccountEntry[] = suiteSettings.bankAccounts?.length
      ? suiteSettings.bankAccounts
      : [{
          id: 'bank-1',
          bankName: businessProfile.bankName || '',
          accountHolder: businessProfile.companyName || '',
          accountNumber: businessProfile.bankAccountNumber || '',
          ifsc: businessProfile.bankIfsc || '',
          branch: businessProfile.bankBranch || '',
          upiId: suiteSettings.upiId || '',
          isDefault: true,
        }];

    const updateBank = (idx: number, patch: Partial<BankAccountEntry>) => {
      const next = banks.map((b, i) => (i === idx ? { ...b, ...patch } : b));
      onUpdateSuiteSettings({
        ...suiteSettings,
        bankAccounts: next,
        upiId: next[0]?.upiId ?? suiteSettings.upiId,
      });
      if (idx === 0) {
        setBusinessProfile({
          ...businessProfile,
          bankName: next[0].bankName,
          bankAccountNumber: next[0].accountNumber,
          bankIfsc: next[0].ifsc,
          bankBranch: next[0].branch,
        });
      }
    };

    return (
      <div className="space-y-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Bank Details (Up to 5 Accounts)</CardTitle>
              <CardDescription>Configure primary and secondary bank accounts &amp; UPI QR options</CardDescription>
            </div>
            {banks.length < 5 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  onUpdateSuiteSettings({
                    ...suiteSettings,
                    bankAccounts: [
                      ...banks,
                      { id: `bank-${banks.length + 1}`, bankName: '', accountHolder: '', accountNumber: '', ifsc: '', branch: '', upiId: '' },
                    ],
                  })
                }
              >
                <Plus className="h-4 w-4 mr-1" /> Add Bank Detail {banks.length + 1}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-5">
            {banks.map((b, idx) => (
              <div key={b.id} className="p-4 border rounded-xl space-y-3 bg-muted/20">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm">Bank Detail {idx === 0 ? '(Primary)' : idx + 1}</span>
                  {idx > 0 && (
                    <Button size="sm" variant="ghost" className="text-destructive h-7" onClick={() => onUpdateSuiteSettings({ ...suiteSettings, bankAccounts: banks.filter((_, i) => i !== idx) })}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div><Label className="text-xs">Account Name</Label><Input value={b.accountHolder} onChange={(e) => updateBank(idx, { accountHolder: e.target.value })} /></div>
                  <div><Label className="text-xs">Bank Name</Label><Input value={b.bankName} onChange={(e) => updateBank(idx, { bankName: e.target.value })} /></div>
                  <div><Label className="text-xs">Account Number</Label><Input value={b.accountNumber} onChange={(e) => updateBank(idx, { accountNumber: e.target.value })} className="font-mono" /></div>
                  <div><Label className="text-xs">Bank IFSC</Label><Input value={b.ifsc} onChange={(e) => updateBank(idx, { ifsc: e.target.value.toUpperCase() })} className="font-mono uppercase" /></div>
                  <div><Label className="text-xs">Branch Name</Label><Input value={b.branch || ''} onChange={(e) => updateBank(idx, { branch: e.target.value })} /></div>
                  <div><Label className="text-xs">UPI ID</Label><Input value={b.upiId || ''} onChange={(e) => updateBank(idx, { upiId: e.target.value })} placeholder="merchant@okicici" /></div>
                </div>
              </div>
            ))}
            <div className="pt-2 space-y-1">
              <ToggleRow label="Print UPI QR on invoice" checked={suiteSettings.showUpiQrOnInvoice} onChange={(v) => onUpdateSuiteSettings({ ...suiteSettings, showUpiQrOnInvoice: v })} />
              <ToggleRow label="UPI QR on invoice with Amount" checked={cfg.upiQrWithAmount} onChange={(v) => setCfg({ upiQrWithAmount: v })} />
            </div>
          </CardContent>
        </Card>
        <Button onClick={() => notifySaved('Bank Details')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Bank Details</Button>
      </div>
    );
  }

  if (activeTab === 'document_options') {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Document Series, Prefix/Postfix Tags &amp; Payment Types</CardTitle>
            <CardDescription>
              Supported dynamic tags: <code className="font-mono">{'{{mm}} {{mmm}} {{xx}} {{xxxx}} {{yy}} {{yyyy}} {{cyy}} {{cyyyy}}'}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {GO_GST_DOC_LABELS.map((docLabel) => {
              const dc = cfg.docConfigs[docLabel] || { docType: docLabel, prefix: 'DOC', postfix: '' };
              const isOpen = openAccordion === docLabel;
              return (
                <div key={docLabel} className="border rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(isOpen ? '' : docLabel)}
                    className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/40 text-sm font-semibold"
                  >
                    <span>{docLabel}</span>
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  {isOpen && (
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div><Label className="text-xs">Prefix</Label><Input value={dc.prefix} onChange={(e) => updateDocCfg(docLabel, { prefix: e.target.value })} className="font-mono" /></div>
                      <div><Label className="text-xs">Postfix</Label><Input value={dc.postfix} onChange={(e) => updateDocCfg(docLabel, { postfix: e.target.value })} className="font-mono" /></div>
                      <div><Label className="text-xs">Document Title</Label><Input value={dc.title || ''} onChange={(e) => updateDocCfg(docLabel, { title: e.target.value })} /></div>
                      <div><Label className="text-xs">Default Payment Type</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={dc.defaultPaymentType || 'CREDIT'} onChange={(e) => updateDocCfg(docLabel, { defaultPaymentType: e.target.value })}>{cfg.paymentTypes.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
                      <div><Label className="text-xs">Default Due Days</Label><Input type="number" value={dc.defaultDueDays ?? 15} onChange={(e) => updateDocCfg(docLabel, { defaultDueDays: Number(e.target.value) })} /></div>
                      <div className="flex items-end gap-4 pb-2">
                        <label className="flex items-center gap-1.5"><input type="checkbox" checked={Boolean(dc.disableTax)} onChange={(e) => updateDocCfg(docLabel, { disableTax: e.target.checked })} /> Disable TAX</label>
                        <label className="flex items-center gap-1.5"><input type="checkbox" checked={Boolean(dc.disablePrice)} onChange={(e) => updateDocCfg(docLabel, { disablePrice: e.target.checked })} /> Disable Price</label>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="p-4 border rounded-xl bg-muted/20 space-y-2">
              <Label className="text-xs font-semibold">Configured Payment Types</Label>
              <div className="flex flex-wrap gap-1.5">
                {cfg.paymentTypes.map((pt) => (
                  <Badge key={pt} variant="secondary">
                    {pt}
                    {pt !== 'CREDIT' && (
                      <button type="button" className="ml-1.5 text-destructive" onClick={() => setCfg({ paymentTypes: cfg.paymentTypes.filter((x) => x !== pt) })}>×</button>
                    )}
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2 pt-1 max-w-sm">
                <Input value={newPayType} onChange={(e) => setNewPayType(e.target.value)} placeholder="Add custom payment mode" className="h-8 text-xs" />
                <Button type="button" size="sm" onClick={() => { if (!newPayType.trim()) return; setCfg({ paymentTypes: [...cfg.paymentTypes, newPayType.trim().toUpperCase()] }); setNewPayType(''); }}>Add Option</Button>
              </div>
            </div>
          </CardContent>
        </Card>
        <Button onClick={() => notifySaved('Document Options')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Document Options</Button>
      </div>
    );
  }

  if (activeTab === 'terms_condition') {
    const termsDocs = GO_GST_DOC_LABELS.slice(0, 14);
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Terms and Condition (14 Document Types)</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {termsDocs.map((docLabel) => {
              const dc = cfg.docConfigs[docLabel] || { docType: docLabel, prefix: 'DOC', postfix: '' };
              const isOpen = openAccordion === docLabel;
              return (
                <div key={docLabel} className="border rounded-lg overflow-hidden">
                  <button type="button" onClick={() => setOpenAccordion(isOpen ? '' : docLabel)} className="w-full flex items-center justify-between px-4 py-2.5 bg-muted/40 text-sm font-semibold">
                    <span>{docLabel}</span>
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  {isOpen && (
                    <div className="p-4 space-y-3 text-xs">
                      {docLabel === 'Sale Invoice' && (
                        <div className="flex gap-2">
                          {(['Tax Invoice', 'Export Invoice'] as const).map((t) => (
                            <Button key={t} size="sm" variant={termsTab === t ? 'default' : 'outline'} onClick={() => setTermsTab(t)}>{t}</Button>
                          ))}
                        </div>
                      )}
                      <div><Label className="text-xs">Title</Label><Input value={dc.termsTitle || 'Terms & Conditions'} onChange={(e) => updateDocCfg(docLabel, { termsTitle: e.target.value })} /></div>
                      <div><Label className="text-xs">Detail ({docLabel === 'Sale Invoice' ? termsTab : docLabel})</Label><textarea className="w-full rounded-md border bg-background p-2.5 text-xs min-h-[90px]" value={dc.termsDetail || ''} onChange={(e) => updateDocCfg(docLabel, { termsDetail: e.target.value })} /></div>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
        <Button onClick={() => notifySaved('Terms & Conditions')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Terms &amp; Conditions</Button>
      </div>
    );
  }

  if (activeTab === 'shipping_envelope') {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Shipping &amp; Envelope Options</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div><Label className="text-xs">Envelope Size</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.envelopeSize} onChange={(e) => setCfg({ envelopeSize: e.target.value as any })}><option>DL (110x220mm)</option><option>C5 (162x229mm)</option><option>A4 Fold</option></select></div>
            <div><Label className="text-xs">Shipping Label Size</Label><select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.shippingLabelSize} onChange={(e) => setCfg({ shippingLabelSize: e.target.value as any })}><option>4x6 Thermal</option><option>A4 (4 per page)</option><option>A5</option></select></div>
            <div><Label className="text-xs">Default Courier</Label><Input value={cfg.shippingDefaultCourier} onChange={(e) => setCfg({ shippingDefaultCourier: e.target.value })} /></div>
          </div>
          <ToggleRow label="Show Company Logo on Shipping Label" checked={cfg.shippingShowLogo} onChange={(v) => setCfg({ shippingShowLogo: v })} />
          <ToggleRow label="Show Contact Phone on Shipping Label" checked={cfg.shippingShowPhone} onChange={(v) => setCfg({ shippingShowPhone: v })} />
          <ToggleRow label="Show Party GSTIN on Shipping Label" checked={cfg.shippingShowGstin} onChange={(v) => setCfg({ shippingShowGstin: v })} />
          <Button onClick={() => notifySaved('Shipping & Envelope Options')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save</Button>
        </CardContent>
      </Card>
    );
  }

  if (activeTab === 'translation_options') {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Translation Options</CardTitle><CardDescription>Choose regional language for invoice labels &amp; prints</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-sm space-y-1">
            <Label className="text-xs">Invoice &amp; Document Language</Label>
            <select className="flex h-10 w-full rounded-md border bg-background px-3 text-sm" value={cfg.documentLanguage} onChange={(e) => setCfg({ documentLanguage: e.target.value })}>
              {['English', 'Hindi (हिन्दी)', 'Tamil (தமிழ்)', 'Telugu (తెలుగు)', 'Kannada (ಕನ್ನಡ)', 'Malayalam (മലയാളം)', 'Gujarati (ગુજરાતી)', 'Marathi (मराठी)', 'Bengali (বাংলা)'].map((lang) => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </div>
          <Button onClick={() => notifySaved('Translation Options')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save</Button>
        </CardContent>
      </Card>
    );
  }

  if (activeTab === 'email_whatsapp_templates') {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Email &amp; WhatsApp Templates</CardTitle>
          <CardDescription>Variables: <code className="font-mono">{'{{party}} {{doc-type}} {{doc-id}} {{doc-date}} {{amount}} {{upi_link}}'}</code></CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <div><Label className="text-xs">Email Subject Template</Label><Input value={cfg.emailSubjectTemplate} onChange={(e) => setCfg({ emailSubjectTemplate: e.target.value })} /></div>
          <div><Label className="text-xs">Email Body Template</Label><textarea className="w-full rounded-md border bg-background p-2.5 min-h-[100px]" value={cfg.emailBodyTemplate} onChange={(e) => setCfg({ emailBodyTemplate: e.target.value })} /></div>
          <div><Label className="text-xs">WhatsApp Message Template</Label><textarea className="w-full rounded-md border bg-background p-2.5 min-h-[80px]" value={cfg.whatsappMsgTemplate} onChange={(e) => setCfg({ whatsappMsgTemplate: e.target.value })} /></div>
          <Button onClick={() => notifySaved('Email & WhatsApp Templates')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Templates</Button>
        </CardContent>
      </Card>
    );
  }

  if (activeTab === 'payment_reminder') {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Payment Reminder Automation</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <ToggleRow label="Enable Automatic Payment Reminders" checked={cfg.autoReminderEnabled} onChange={(v) => setCfg({ autoReminderEnabled: v })} />
          <ToggleRow label="Remind on Due Date" checked={cfg.reminderOnDueDate} onChange={(v) => setCfg({ reminderOnDueDate: v })} />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div><Label className="text-xs">Remind Before Due (Days)</Label><Input type="number" value={cfg.reminderBeforeDays} onChange={(e) => setCfg({ reminderBeforeDays: Number(e.target.value) })} /></div>
            <div><Label className="text-xs">Follow-up After Overdue (Days)</Label><Input type="number" value={cfg.reminderAfterDays} onChange={(e) => setCfg({ reminderAfterDays: Number(e.target.value) })} /></div>
          </div>
          <div className="flex gap-4 text-xs pt-1">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={cfg.reminderChannels.whatsapp} onChange={(e) => setCfg({ reminderChannels: { ...cfg.reminderChannels, whatsapp: e.target.checked } })} /> WhatsApp</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={cfg.reminderChannels.email} onChange={(e) => setCfg({ reminderChannels: { ...cfg.reminderChannels, email: e.target.checked } })} /> Email</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={cfg.reminderChannels.sms} onChange={(e) => setCfg({ reminderChannels: { ...cfg.reminderChannels, sms: e.target.checked } })} /> SMS</label>
          </div>
          <div><Label className="text-xs">Reminder Message Template</Label><textarea className="w-full rounded-md border bg-background p-2.5 text-xs min-h-[80px]" value={suiteSettings.reminderTemplate} onChange={(e) => onUpdateSuiteSettings({ ...suiteSettings, reminderTemplate: e.target.value })} /></div>
          <Button onClick={() => notifySaved('Payment Reminders')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Reminder Settings</Button>
        </CardContent>
      </Card>
    );
  }

  // Design Custom Header
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Design Custom Header</CardTitle><CardDescription>Customize your invoice letterhead layout, tagline, banner image &amp; accent color</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <ToggleRow label="Use your own custom designed header" checked={cfg.useCustomHeader} onChange={(v) => setCfg({ useCustomHeader: v })} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <Label className="text-xs">Select Layout</Label>
            <select className="flex h-9 w-full rounded-md border bg-background px-2" value={cfg.customHeaderLayout} onChange={(e) => setCfg({ customHeaderLayout: e.target.value as any })}>
              <option>Logo Left</option><option>Logo Center</option><option>Logo Right</option><option>Banner</option>
            </select>
          </div>
          <div><Label className="text-xs">Header Accent Color</Label><Input type="color" value={cfg.customHeaderColor} onChange={(e) => setCfg({ customHeaderColor: e.target.value })} className="h-9 p-1" /></div>
          <div><Label className="text-xs">Tagline</Label><Input value={cfg.customHeaderTagline} onChange={(e) => setCfg({ customHeaderTagline: e.target.value })} /></div>
        </div>
        <div className="p-4 border-2 rounded-xl bg-white text-slate-900" style={{ borderColor: cfg.customHeaderColor }}>
          <div className={`flex items-center gap-4 ${cfg.customHeaderLayout === 'Logo Center' ? 'flex-col text-center' : cfg.customHeaderLayout === 'Logo Right' ? 'flex-row-reverse justify-between' : 'justify-between'}`}>
            <div>
              <p className="text-lg font-extrabold" style={{ color: cfg.customHeaderColor }}>{businessProfile.companyName || 'YOUR COMPANY NAME'}</p>
              <p className="text-xs text-slate-500">{cfg.customHeaderTagline}</p>
              <p className="text-xs text-slate-600 mt-1">{businessProfile.address || 'Address'} {businessProfile.gstin ? `· GSTIN: ${businessProfile.gstin}` : ''}</p>
            </div>
            <Badge style={{ backgroundColor: cfg.customHeaderColor }} className="text-white">TAX INVOICE</Badge>
          </div>
        </div>
        <Button onClick={() => notifySaved('Custom Header')} className="bg-[#00A878] hover:bg-[#059669] text-white"><Save className="h-4 w-4 mr-2" /> Save Header Design</Button>
      </CardContent>
    </Card>
  );
}
