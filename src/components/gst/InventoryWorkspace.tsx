import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  PackageSearch, Plus, Search, Trash2, Pencil, Barcode, Layers, AlertTriangle, Factory, Upload, Download, Printer
} from 'lucide-react';
import type { BomRecipe, ProductBatch, ProductMeta, ProductSerial, SuiteSettings } from '@/lib/gst-suite-types';
import type { InventoryItem } from '@/lib/types';
import { UQC_LIST } from '@/lib/invoiceUtils';
import { downloadTextFile, formatINR } from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';

interface Props {
  inventory: InventoryItem[];
  setInventory: (i: InventoryItem[]) => void;
  productMeta: Record<string, ProductMeta>;
  onSaveProductMeta: (meta: ProductMeta) => void;
  boms: BomRecipe[];
  onSaveBom: (bom: BomRecipe) => void;
  onDeleteBom: (id: string) => void;
  suiteSettings: SuiteSettings;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onLogActivity: (action: 'Create' | 'Edit' | 'Delete' | 'Export', target: string, details: string) => void;
}

export function InventoryWorkspace({
  inventory,
  setInventory,
  productMeta,
  onSaveProductMeta,
  boms,
  onSaveBom,
  onDeleteBom,
  suiteSettings,
  canAdd = true,
  canEdit = true,
  canDelete = true,
  onLogActivity,
}: Props) {
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Product modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [name, setName] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [unit, setUnit] = useState('NOS-NUMBERS');
  const [basePrice, setBasePrice] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [taxRate, setTaxRate] = useState('18');
  const [currentStock, setCurrentStock] = useState('0');
  const [lowStockAlert, setLowStockAlert] = useState('5');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('General');
  const [trackingMode, setTrackingMode] = useState<'normal' | 'batch' | 'serial'>('normal');
  const [batches, setBatches] = useState<ProductBatch[]>([]);
  const [serials, setSerials] = useState<ProductSerial[]>([]);
  const [priceList, setPriceList] = useState<Record<string, number>>({});
  const [newSerialText, setNewSerialText] = useState('');

  // Barcode modal
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);

  // BOM modal
  const [bomOpen, setBomOpen] = useState(false);
  const [bomFinishedId, setBomFinishedId] = useState('');
  const [bomOutputQty, setBomOutputQty] = useState('1');
  const [bomComponents, setBomComponents] = useState<{ productId: string; quantity: number }[]>([{ productId: '', quantity: 1 }]);

  const lowStockItems = useMemo(
    () =>
      inventory.filter((item) => {
        const threshold = productMeta[item.id]?.lowStockAlert ?? 5;
        return item.currentStock <= threshold;
      }),
    [inventory, productMeta],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      const threshold = productMeta[item.id]?.lowStockAlert ?? 5;
      if (lowStockOnly && item.currentStock > threshold) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.hsnCode || '').toLowerCase().includes(q) ||
        (productMeta[item.id]?.barcode || '').toLowerCase().includes(q)
      );
    });
  }, [inventory, productMeta, search, lowStockOnly]);

  const openModal = (item?: InventoryItem) => {
    setEditing(item || null);
    setName(item?.name || '');
    setHsnCode(item?.hsnCode || '');
    setUnit(item?.unit || 'NOS-NUMBERS');
    setBasePrice(item ? String(item.basePrice) : '');
    setTaxRate(item ? String(item.taxRate) : '18');
    setCurrentStock(item ? String(item.currentStock) : '0');
    const m = item ? productMeta[item.id] : undefined;
    setPurchasePrice(m?.purchasePrice ? String(m.purchasePrice) : '');
    setMrp(m?.mrp ? String(m.mrp) : '');
    setLowStockAlert(m?.lowStockAlert !== undefined ? String(m.lowStockAlert) : '5');
    setBarcode(m?.barcode || `RL${String(Math.floor(10000000 + Math.random() * 89999999))}`);
    setCategory(m?.category || 'General');
    setTrackingMode(m?.trackingMode || 'normal');
    setBatches(m?.batches || []);
    setSerials(m?.serials || []);
    setPriceList(m?.priceList || {});
    setEditorOpen(true);
  };

  const handleSave = () => {
    if (!name.trim() || !basePrice) {
      toast({ title: 'Required Fields', description: 'Product name and selling price are required.', variant: 'destructive' });
      return;
    }
    const id = editing?.id || crypto.randomUUID();
    const stockVal =
      trackingMode === 'batch' && batches.length > 0
        ? batches.reduce((s, b) => s + (Number(b.qty) || 0), 0)
        : trackingMode === 'serial' && serials.length > 0
        ? serials.filter((s) => s.status === 'available').length
        : Number(currentStock) || 0;

    const item: InventoryItem = {
      id,
      name: name.trim(),
      hsnCode: hsnCode.trim(),
      basePrice: Number(basePrice) || 0,
      taxRate: Number(taxRate) || 0,
      currentStock: stockVal,
      unit,
      createdAt: editing?.createdAt || Date.now(),
    };

    const nextInv = editing ? inventory.map((i) => (i.id === id ? item : i)) : [...inventory, item];
    setInventory(nextInv);
    onSaveProductMeta({
      inventoryId: id,
      trackingMode,
      lowStockAlert: Number(lowStockAlert) || 5,
      allowNegativeStock: true,
      purchasePrice: Number(purchasePrice) || 0,
      mrp: Number(mrp) || undefined,
      barcode: barcode.trim(),
      category: category.trim(),
      batches,
      serials,
      priceList,
    });
    onLogActivity(editing ? 'Edit' : 'Create', item.name, `Stock ${stockVal}, HSN ${item.hsnCode || '-'}`);
    setEditorOpen(false);
    toast({ title: editing ? 'Product Updated' : 'Product Added', description: item.name });
  };

  const handleSaveBom = () => {
    const finished = inventory.find((i) => i.id === bomFinishedId);
    if (!finished) {
      toast({ title: 'Select Finished Product', variant: 'destructive' });
      return;
    }
    const validComps = bomComponents
      .map((c) => {
        const prod = inventory.find((i) => i.id === c.productId);
        return prod ? { productId: prod.id, productName: prod.name, quantity: Number(c.quantity) || 1, unit: prod.unit } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (validComps.length === 0) {
      toast({ title: 'Add Raw Material Components', variant: 'destructive' });
      return;
    }
    onSaveBom({
      id: crypto.randomUUID(),
      finishedProductId: finished.id,
      finishedProductName: finished.name,
      outputQuantity: Number(bomOutputQty) || 1,
      components: validComps,
      createdAt: Date.now(),
    });
    onLogActivity('Create', finished.name, `BOM recipe with ${validComps.length} component(s)`);
    setBomOpen(false);
    toast({ title: 'BOM Recipe Saved', description: `${finished.name} bill of materials created.` });
  };

  const handleProduceFromBom = (bom: BomRecipe) => {
    const next = inventory.map((inv) => {
      if (inv.id === bom.finishedProductId) {
        return { ...inv, currentStock: inv.currentStock + bom.outputQuantity };
      }
      const comp = bom.components.find((c) => c.productId === inv.id);
      if (comp) {
        return { ...inv, currentStock: inv.currentStock - comp.quantity };
      }
      return inv;
    });
    setInventory(next);
    onLogActivity('Create', bom.finishedProductName, `Assembled ${bom.outputQuantity} unit(s) via BOM`);
    toast({ title: 'Production Completed', description: `Added ${bom.outputQuantity} × ${bom.finishedProductName} and deducted raw stock.` });
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rows = String(reader.result || '').split(/\r?\n/).filter((r) => r.trim());
      const added: InventoryItem[] = [];
      for (let i = 0; i < rows.length; i++) {
        const cols = rows[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        if (i === 0 && /name/i.test(cols[0])) continue;
        if (!cols[0]) continue;
        added.push({
          id: crypto.randomUUID(),
          name: cols[0],
          hsnCode: cols[1] || '',
          basePrice: Number(cols[2]) || 0,
          taxRate: Number(cols[3]) || 18,
          currentStock: Number(cols[4]) || 0,
          unit: cols[5] || 'NOS-NUMBERS',
          createdAt: Date.now(),
        });
      }
      if (added.length) {
        setInventory([...inventory, ...added]);
        toast({ title: 'Products Imported', description: `${added.length} item(s) added.` });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    const header = 'Name,HSN,SellingPrice,TaxRate,CurrentStock,Unit';
    const rows = inventory.map((i) =>
      [i.name, i.hsnCode, i.basePrice, i.taxRate, i.currentStock, i.unit]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
    downloadTextFile([header, ...rows].join('\n'), 'inventory-products.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-2xl font-semibold flex items-center gap-2">
            <PackageSearch className="h-6 w-6 text-primary" /> Products, Inventory, Batch/Serial &amp; BOM
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Normal, Batch &amp; Serial tracking, Low/Negative stock alerts, Price Lists, Bill of Materials &amp; Barcodes.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setBarcodeModalOpen(true)}>
            <Barcode className="h-4 w-4 mr-1.5" /> Barcode Labels
          </Button>
          <label className="inline-flex items-center justify-center h-9 px-3 rounded-md border border-input bg-background text-xs font-medium cursor-pointer hover:bg-muted">
            <Upload className="h-3.5 w-3.5 mr-1.5" /> Import CSV
            <input type="file" accept=".csv,.txt" className="hidden" onChange={handleImportCsv} />
          </label>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5 mr-1.5" /> Export CSV
          </Button>
          {canAdd && (
            <Button onClick={() => openModal()}>
              <Plus className="h-4 w-4 mr-2" /> Add Product
            </Button>
          )}
        </div>
      </div>

      {lowStockItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-warning/30 bg-warning-subtle/40 text-sm">
          <div className="flex items-center gap-2 text-warning font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {lowStockItems.length} product(s) are low or negative on stock (e.g. {lowStockItems.slice(0, 3).map((i) => i.name).join(', ')}).
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={() => setLowStockOnly(!lowStockOnly)}>
            {lowStockOnly ? 'Show All Products' : 'Filter Low Stock'}
          </Button>
        </div>
      )}

      <Tabs defaultValue="catalog" className="space-y-4">
        <TabsList>
          <TabsTrigger value="catalog">Product Master ({inventory.length})</TabsTrigger>
          <TabsTrigger value="manage_stock">Manage Stock</TabsTrigger>
          <TabsTrigger value="pricelists">Price Lists</TabsTrigger>
          <TabsTrigger value="bom">Bill of Materials ({boms.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="space-y-4">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, HSN/SAC, or barcode..."
              className="pl-9"
            />
          </div>

          <Card>
            <CardContent className="p-0">
              {filtered.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground text-sm">No products found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="p-3">Product &amp; Barcode</th>
                        <th className="p-3">Tracking</th>
                        <th className="p-3">HSN/SAC</th>
                        <th className="p-3 text-right">Stock</th>
                        <th className="p-3 text-right">Purchase / Sale</th>
                        <th className="p-3 text-right">GST</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filtered.map((item) => {
                        const m = productMeta[item.id];
                        const isLow = item.currentStock <= (m?.lowStockAlert ?? 5);
                        return (
                          <tr key={item.id} className="hover:bg-muted/30">
                            <td className="p-3">
                              <div className="font-semibold">{item.name}</div>
                              <div className="text-xs font-mono text-muted-foreground">
                                {m?.category || 'General'} {m?.barcode ? `· ${m.barcode}` : ''}
                              </div>
                            </td>
                            <td className="p-3">
                              <Badge variant="outline" className="capitalize">
                                <Layers className="h-3 w-3 mr-1" /> {m?.trackingMode || 'normal'}
                              </Badge>
                            </td>
                            <td className="p-3 font-mono text-xs">{item.hsnCode || '-'}</td>
                            <td className="p-3 text-right">
                              <span className={`font-mono font-bold ${item.currentStock < 0 ? 'text-destructive' : isLow ? 'text-warning' : 'text-credit'}`}>
                                {item.currentStock} {(item.unit || 'NOS').split('-')[0]}
                              </span>
                            </td>
                            <td className="p-3 text-right font-mono text-xs">
                              <div>Sale: <strong>{formatINR(item.basePrice)}</strong></div>
                              {m?.purchasePrice ? <div className="text-muted-foreground">Buy: {formatINR(m.purchasePrice)}</div> : null}
                            </td>
                            <td className="p-3 text-right font-mono">{item.taxRate}%</td>
                            <td className="p-3">
                              <div className="flex justify-end gap-1">
                                {canEdit && (
                                  <Button size="icon" variant="ghost" onClick={() => openModal(item)}>
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                )}
                                {canDelete && (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="text-destructive"
                                    onClick={() => {
                                      if (confirm(`Delete ${item.name}?`)) {
                                        setInventory(inventory.filter((x) => x.id !== item.id));
                                        onLogActivity('Delete', item.name, 'Removed product');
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
        </TabsContent>

        <TabsContent value="manage_stock">
          <Card>
            <CardHeader>
              <CardTitle>Bulk Stock Adjustment (Manage Stock)</CardTitle>
              <CardDescription>Adjust opening, damaged, or physical audit stock quantities directly</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Product</th>
                    <th className="p-3 text-left">HSN</th>
                    <th className="p-3 text-right">Current Stock</th>
                    <th className="p-3 text-right">Quick Adjust (+/-)</th>
                    <th className="p-3 text-right">Set Exact Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {inventory.map((item) => (
                    <tr key={item.id}>
                      <td className="p-3 font-medium">{item.name}</td>
                      <td className="p-3 font-mono text-xs">{item.hsnCode || '-'}</td>
                      <td className="p-3 text-right font-mono font-bold">{item.currentStock}</td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-1">
                          {[-5, -1, 1, 5, 10].map((delta) => (
                            <Button
                              key={delta}
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs font-mono"
                              onClick={() => {
                                setInventory(
                                  inventory.map((x) =>
                                    x.id === item.id ? { ...x, currentStock: x.currentStock + delta } : x,
                                  ),
                                );
                                onLogActivity('Edit', item.name, `Adjusted stock by ${delta > 0 ? '+' : ''}${delta}`);
                              }}
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </Button>
                          ))}
                        </div>
                      </td>
                      <td className="p-2 text-right">
                        <Input
                          type="number"
                          className="h-8 w-24 ml-auto text-right font-mono text-xs"
                          value={item.currentStock}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setInventory(inventory.map((x) => (x.id === item.id ? { ...x, currentStock: val } : x)));
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pricelists">
          <Card>
            <CardHeader>
              <CardTitle>Tiered Price Lists</CardTitle>
              <CardDescription>Configure custom Retail, Wholesale &amp; Distributor pricing per product</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 text-left">Product</th>
                    <th className="p-3 text-right">Base Price</th>
                    {suiteSettings.priceListTiers.map((tier) => (
                      <th key={tier} className="p-3 text-right">{tier} (₹)</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {inventory.map((item) => {
                    const meta = productMeta[item.id] || {
                      inventoryId: item.id,
                      trackingMode: 'normal',
                      lowStockAlert: 5,
                      allowNegativeStock: true,
                      purchasePrice: 0,
                      batches: [],
                      serials: [],
                      priceList: {},
                    };
                    return (
                      <tr key={item.id}>
                        <td className="p-3 font-medium">{item.name}</td>
                        <td className="p-3 text-right font-mono">{formatINR(item.basePrice)}</td>
                        {suiteSettings.priceListTiers.map((tier) => (
                          <td key={tier} className="p-2 text-right">
                            <Input
                              type="number"
                              className="h-8 w-28 ml-auto text-right font-mono text-xs"
                              value={meta.priceList?.[tier] ?? item.basePrice}
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                onSaveProductMeta({
                                  ...meta,
                                  priceList: { ...(meta.priceList || {}), [tier]: val },
                                });
                              }}
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bom" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              Define raw material recipes to assemble finished goods and automatically update stock.
            </p>
            {canAdd && (
              <Button onClick={() => setBomOpen(true)}>
                <Factory className="h-4 w-4 mr-2" /> New BOM Recipe
              </Button>
            )}
          </div>
          {boms.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No Bill of Materials recipes yet. Create a BOM to assemble finished goods from raw materials.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {boms.map((bom) => (
                <Card key={bom.id}>
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-base">{bom.finishedProductName}</CardTitle>
                        <CardDescription>Produces {bom.outputQuantity} unit(s) per batch</CardDescription>
                      </div>
                      <Button size="sm" onClick={() => handleProduceFromBom(bom)}>
                        Assemble Batch
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    <div className="divide-y border rounded-lg">
                      {bom.components.map((c, idx) => (
                        <div key={idx} className="flex justify-between p-2">
                          <span>{c.productName}</span>
                          <span className="font-mono font-semibold">{c.quantity} {(c.unit || 'NOS').split('-')[0]}</span>
                        </div>
                      ))}
                    </div>
                    {canDelete && (
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onDeleteBom(bom.id)}>
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete Recipe
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Product Editor Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : 'Add Product / Service'}</DialogTitle>
            <DialogDescription>Configure HSN/SAC, pricing, tracking mode, batches &amp; serial numbers.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <Label className="text-xs">Product / Service Name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. HP ProBook 450 G10" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">HSN / SAC Code</Label>
              <Input value={hsnCode} onChange={(e) => setHsnCode(e.target.value)} placeholder="8471" className="font-mono" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Unit (UQC)</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              >
                {UQC_LIST.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Selling Price (₹) *</Label>
              <Input type="number" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Purchase Price (₹)</Label>
              <Input type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">MRP (₹)</Label>
              <Input type="number" value={mrp} onChange={(e) => setMrp(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">GST Rate (%)</Label>
              <Input type="number" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Barcode / SKU</Label>
              <Input value={barcode} onChange={(e) => setBarcode(e.target.value)} className="font-mono" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Low Stock Alert Threshold</Label>
              <Input type="number" value={lowStockAlert} onChange={(e) => setLowStockAlert(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Tracking Mode</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={trackingMode}
                onChange={(e) => setTrackingMode(e.target.value as any)}
              >
                <option value="normal">Normal Stock</option>
                <option value="batch">Batch-wise (Expiry / Size / Color)</option>
                <option value="serial">Serial No.-wise (Warranty)</option>
              </select>
            </div>
            {trackingMode === 'normal' && (
              <div className="space-y-1">
                <Label className="text-xs">Current Stock</Label>
                <Input type="number" value={currentStock} onChange={(e) => setCurrentStock(e.target.value)} />
              </div>
            )}
          </div>

          {trackingMode === 'batch' && (
            <div className="space-y-2 border rounded-xl p-3 bg-muted/30">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-semibold">Batches</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setBatches([...batches, { id: crypto.randomUUID(), batchNo: `B-${batches.length + 1}`, qty: 10 }])
                  }
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Batch
                </Button>
              </div>
              {batches.map((b) => (
                <div key={b.id} className="grid grid-cols-5 gap-2">
                  <Input
                    className="h-8 text-xs"
                    placeholder="Batch #"
                    value={b.batchNo}
                    onChange={(e) => setBatches(batches.map((x) => (x.id === b.id ? { ...x, batchNo: e.target.value } : x)))}
                  />
                  <Input
                    type="date"
                    className="h-8 text-xs"
                    value={b.expiryDate || ''}
                    onChange={(e) => setBatches(batches.map((x) => (x.id === b.id ? { ...x, expiryDate: e.target.value } : x)))}
                  />
                  <Input
                    className="h-8 text-xs"
                    placeholder="Size"
                    value={b.size || ''}
                    onChange={(e) => setBatches(batches.map((x) => (x.id === b.id ? { ...x, size: e.target.value } : x)))}
                  />
                  <Input
                    className="h-8 text-xs"
                    placeholder="Color"
                    value={b.color || ''}
                    onChange={(e) => setBatches(batches.map((x) => (x.id === b.id ? { ...x, color: e.target.value } : x)))}
                  />
                  <Input
                    type="number"
                    className="h-8 text-xs"
                    placeholder="Qty"
                    value={b.qty}
                    onChange={(e) => setBatches(batches.map((x) => (x.id === b.id ? { ...x, qty: Number(e.target.value) } : x)))}
                  />
                </div>
              ))}
            </div>
          )}

          {trackingMode === 'serial' && (
            <div className="space-y-2 border rounded-xl p-3 bg-muted/30">
              <Label className="text-xs font-semibold">Serial Numbers</Label>
              <div className="flex gap-2">
                <Input
                  className="h-8 text-xs font-mono"
                  placeholder="Enter Serial / IMEI number and press Add"
                  value={newSerialText}
                  onChange={(e) => setNewSerialText(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (!newSerialText.trim()) return;
                    setSerials([
                      ...serials,
                      { id: crypto.randomUUID(), serialNo: newSerialText.trim(), status: 'available', warrantyMonths: 12 },
                    ]);
                    setNewSerialText('');
                  }}
                >
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {serials.map((s) => (
                  <Badge key={s.id} variant="secondary" className="font-mono text-xs">
                    {s.serialNo}
                    <button
                      type="button"
                      className="ml-1.5 text-destructive"
                      onClick={() => setSerials(serials.filter((x) => x.id !== s.id))}
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Product</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* BOM Modal */}
      <Dialog open={bomOpen} onOpenChange={setBomOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Bill of Materials (BOM)</DialogTitle>
            <DialogDescription>Link raw materials to assemble a finished good.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Finished Product</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={bomFinishedId}
                  onChange={(e) => setBomFinishedId(e.target.value)}
                >
                  <option value="">-- Select Product --</option>
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>{i.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Output Qty</Label>
                <Input type="number" min="1" value={bomOutputQty} onChange={(e) => setBomOutputQty(e.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label className="text-xs">Raw Material Components</Label>
                <Button type="button" size="sm" variant="outline" onClick={() => setBomComponents([...bomComponents, { productId: '', quantity: 1 }])}>
                  + Row
                </Button>
              </div>
              {bomComponents.map((c, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2">
                  <select
                    className="col-span-2 h-9 rounded-md border bg-background px-2 text-xs"
                    value={c.productId}
                    onChange={(e) =>
                      setBomComponents(bomComponents.map((x, i) => (i === idx ? { ...x, productId: e.target.value } : x)))
                    }
                  >
                    <option value="">-- Select Material --</option>
                    {inventory.map((i) => (
                      <option key={i.id} value={i.id}>{i.name}</option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    className="h-9 text-xs"
                    value={c.quantity}
                    onChange={(e) =>
                      setBomComponents(bomComponents.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBomOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveBom}>Save BOM</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable Barcode Labels Modal */}
      <Dialog open={barcodeModalOpen} onOpenChange={setBarcodeModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Product Barcode &amp; Label Sheet</span>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-1.5" /> Print Labels
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {inventory.map((item) => {
              const code = productMeta[item.id]?.barcode || item.id.slice(0, 10).toUpperCase();
              return (
                <div key={item.id} className="border rounded-lg p-3 bg-white text-black text-center space-y-1">
                  <p className="font-bold text-xs truncate">{item.name}</p>
                  <p className="text-[11px] font-semibold">MRP/Rate: {formatINR(productMeta[item.id]?.mrp || item.basePrice)}</p>
                  <svg viewBox="0 0 120 32" className="w-full h-8 mx-auto">
                    {code.split('').map((ch, idx) => {
                      const w = (ch.charCodeAt(0) % 3) + 1;
                      return <rect key={idx} x={6 + idx * 9} y={2} width={w * 2} height={26} fill="#000" />;
                    })}
                  </svg>
                  <p className="font-mono text-[10px] tracking-widest">{code}</p>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
