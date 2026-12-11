import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calculator, CheckCircle2, Copy, Search, ShieldCheck, AlertCircle, UserPlus, Loader2 } from 'lucide-react';
import {
  COMMON_HSN_SAC_CODES,
  calculateGSTBreakdown,
  formatINR,
  lookupGstinPortal,
  validateGSTIN,
  type GstinPortalLookupResult,
} from '@/lib/gst-tools';
import { toast } from '@/hooks/use-toast';
import type { Client } from '@/lib/types';

interface Props {
  onCreatePartyFromGstin?: (party: Partial<Client> & { stateName?: string; stateCode?: string; pan?: string }) => void;
}

export function FreeGstTools({ onCreatePartyFromGstin }: Props) {
  // GST Calculator state
  const [calcAmount, setCalcAmount] = useState('10000');
  const [calcRate, setCalcRate] = useState(18);
  const [calcCess, setCalcCess] = useState('0');
  const [calcMode, setCalcMode] = useState<'excluding' | 'including'>('excluding');
  const [calcSupply, setCalcSupply] = useState<'intra' | 'inter'>('intra');

  const calcResult = useMemo(
    () =>
      calculateGSTBreakdown({
        amount: parseFloat(calcAmount) || 0,
        rate: calcRate,
        mode: calcMode,
        supplyType: calcSupply,
        cessRate: parseFloat(calcCess) || 0,
      }),
    [calcAmount, calcRate, calcMode, calcSupply, calcCess],
  );

  // GSTIN Lookup state
  const [gstinInput, setGstinInput] = useState('27AAACT2727Q1ZW');
  const gstinCheck = useMemo(() => (gstinInput.trim() ? validateGSTIN(gstinInput) : null), [gstinInput]);
  const [quickName, setQuickName] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalInfo, setPortalInfo] = useState<GstinPortalLookupResult | null>(null);

  useEffect(() => {
    const clean = gstinInput.trim().toUpperCase();
    if (clean.length !== 15 || !validateGSTIN(clean).valid) {
      setPortalInfo(null);
      return;
    }
    const timer = setTimeout(async () => {
      setPortalLoading(true);
      const res = await lookupGstinPortal(clean);
      setPortalLoading(false);
      if ('source' in res) {
        setPortalInfo(res);
        if (res.found && res.legalName) setQuickName(res.legalName);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [gstinInput]);

  // HSN Finder state
  const [hsnQuery, setHsnQuery] = useState('');
  const [hsnTypeFilter, setHsnTypeFilter] = useState<'ALL' | 'HSN' | 'SAC'>('ALL');
  const filteredHsn = useMemo(() => {
    const q = hsnQuery.trim().toLowerCase();
    return COMMON_HSN_SAC_CODES.filter((item) => {
      if (hsnTypeFilter !== 'ALL' && item.type !== hsnTypeFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [hsnQuery, hsnTypeFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-headline text-2xl font-semibold text-foreground">GST Compliance &amp; Free Utility Tools</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Instant GST calculator, GSTIN checksum &amp; state validator, and searchable HSN/SAC directory.
        </p>
      </div>

      <Tabs defaultValue="calculator" className="space-y-4">
        <TabsList className="grid w-full max-w-xl grid-cols-3">
          <TabsTrigger value="calculator" className="gap-1.5">
            <Calculator className="h-4 w-4" /> GST Calculator
          </TabsTrigger>
          <TabsTrigger value="gstin" className="gap-1.5">
            <ShieldCheck className="h-4 w-4" /> GSTIN Lookup
          </TabsTrigger>
          <TabsTrigger value="hsn" className="gap-1.5">
            <Search className="h-4 w-4" /> HSN / SAC Finder
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calculator">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Tax Parameters</CardTitle>
                <CardDescription>Compute CGST + SGST or IGST in exclusive or reverse-inclusive mode</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="gst-calc-amount">Amount (₹)</Label>
                  <Input
                    id="gst-calc-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={calcAmount}
                    onChange={(e) => setCalcAmount(e.target.value)}
                    className="text-lg font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>GST Slab Rate</Label>
                  <div className="grid grid-cols-6 gap-2">
                    {[0, 3, 5, 12, 18, 28].map((r) => (
                      <Button
                        key={r}
                        type="button"
                        variant={calcRate === r ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setCalcRate(r)}
                      >
                        {r}%
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Calculation Mode</Label>
                    <div className="grid grid-cols-2 gap-1.5 bg-muted p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setCalcMode('excluding')}
                        className={`py-1.5 rounded text-xs font-medium transition ${
                          calcMode === 'excluding' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        Exclusive (+GST)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalcMode('including')}
                        className={`py-1.5 rounded text-xs font-medium transition ${
                          calcMode === 'including' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        Inclusive (Reverse)
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Supply Type</Label>
                    <div className="grid grid-cols-2 gap-1.5 bg-muted p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setCalcSupply('intra')}
                        className={`py-1.5 rounded text-xs font-medium transition ${
                          calcSupply === 'intra' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        Intra (CGST+SGST)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalcSupply('inter')}
                        className={`py-1.5 rounded text-xs font-medium transition ${
                          calcSupply === 'inter' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        Inter (IGST)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="gst-calc-cess">Additional Cess (%) — Optional</Label>
                  <Input
                    id="gst-calc-cess"
                    type="number"
                    min="0"
                    step="0.1"
                    value={calcCess}
                    onChange={(e) => setCalcCess(e.target.value)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-primary/20 bg-primary/[0.02]">
              <CardHeader>
                <CardTitle>Tax Breakdown</CardTitle>
                <CardDescription>
                  {calcMode === 'excluding' ? 'GST added on top of base amount' : 'Tax extracted from GST-inclusive MRP'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-card border">
                    <p className="text-xs text-muted-foreground">Taxable Value</p>
                    <p className="text-2xl font-bold font-mono mt-1">{formatINR(calcResult.taxable)}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-card border">
                    <p className="text-xs text-muted-foreground">Total Tax ({calcRate}%)</p>
                    <p className="text-2xl font-bold font-mono mt-1 text-primary">{formatINR(calcResult.totalTax)}</p>
                  </div>
                </div>

                <div className="rounded-xl bg-card border divide-y text-sm">
                  {calcSupply === 'intra' ? (
                    <>
                      <div className="flex justify-between px-4 py-2.5">
                        <span className="text-muted-foreground">CGST ({calcRate / 2}%)</span>
                        <span className="font-mono font-medium">{formatINR(calcResult.cgst)}</span>
                      </div>
                      <div className="flex justify-between px-4 py-2.5">
                        <span className="text-muted-foreground">SGST ({calcRate / 2}%)</span>
                        <span className="font-mono font-medium">{formatINR(calcResult.sgst)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-muted-foreground">IGST ({calcRate}%)</span>
                      <span className="font-mono font-medium">{formatINR(calcResult.igst)}</span>
                    </div>
                  )}
                  {calcResult.cess > 0 && (
                    <div className="flex justify-between px-4 py-2.5">
                      <span className="text-muted-foreground">Cess ({calcCess}%)</span>
                      <span className="font-mono font-medium">{formatINR(calcResult.cess)}</span>
                    </div>
                  )}
                  <div className="flex justify-between px-4 py-3 bg-credit-subtle/50 font-bold text-base">
                    <span>Gross Invoice Amount</span>
                    <span className="font-mono text-credit">{formatINR(calcResult.total)}</span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    const summary = `Taxable: ${formatINR(calcResult.taxable)} | Tax (${calcRate}%): ${formatINR(calcResult.totalTax)} | Total: ${formatINR(calcResult.total)}`;
                    navigator.clipboard.writeText(summary);
                    toast({ title: 'Copied', description: summary });
                  }}
                >
                  <Copy className="h-4 w-4 mr-2" /> Copy Calculation Summary
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="gstin">
          <Card>
            <CardHeader>
              <CardTitle>GSTIN Validator &amp; 1-Click Party Auto-Fill</CardTitle>
              <CardDescription>
                Verifies the 15-character GSTIN format, mod-36 check digit, state code, PAN, and entity constitution.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="md:col-span-2 space-y-1.5">
                  <Label htmlFor="gstin-lookup-input">Enter 15-Digit GSTIN</Label>
                  <Input
                    id="gstin-lookup-input"
                    value={gstinInput}
                    maxLength={15}
                    onChange={(e) => setGstinInput(e.target.value.toUpperCase())}
                    placeholder="e.g. 27AABCU9603R1ZM"
                    className="font-mono uppercase tracking-wider text-base"
                  />
                </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setGstinInput('27AAACT2727Q1ZW')}
                        className="w-full"
                      >
                        Try Sample GSTIN
                      </Button>
                    </div>
                  </div>
                  {portalLoading && (
                    <div className="text-xs text-[#00A878] flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching GST Portal details...
                    </div>
                  )}
                  {portalInfo?.found && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/30 p-3 text-xs space-y-1">
                      <div className="font-semibold text-foreground">{portalInfo.legalName} ({portalInfo.status || 'Active'})</div>
                      <div className="text-muted-foreground">{portalInfo.fullAddress}</div>
                    </div>
                  )}

              {gstinCheck && (
                <div className="rounded-xl border p-5 space-y-4 bg-muted/30">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {gstinCheck.valid && gstinCheck.checksumValid ? (
                        <CheckCircle2 className="h-5 w-5 text-credit" />
                      ) : (
                        <AlertCircle className="h-5 w-5 text-warning" />
                      )}
                      <span className="font-semibold">
                        {gstinCheck.valid && gstinCheck.checksumValid
                          ? 'Valid Active Format & Checksum Verified'
                          : gstinCheck.valid
                          ? 'Format Valid (Checksum Mismatch)'
                          : 'Invalid GSTIN Format'}
                      </span>
                    </div>
                    <Badge variant={gstinCheck.checksumValid ? 'default' : 'secondary'}>
                      {gstinCheck.checksumValid ? 'Checksum OK' : 'Check Digit Alert'}
                    </Badge>
                  </div>

                  {gstinCheck.error && <p className="text-xs text-warning font-medium">{gstinCheck.error}</p>}

                  {gstinCheck.valid && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div className="p-3 rounded-lg bg-card border">
                        <p className="text-xs text-muted-foreground">State &amp; Code</p>
                        <p className="font-semibold mt-0.5">
                          {gstinCheck.stateCode} — {gstinCheck.stateName}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-card border">
                        <p className="text-xs text-muted-foreground">Extracted PAN</p>
                        <p className="font-mono font-semibold mt-0.5">{gstinCheck.pan}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-card border">
                        <p className="text-xs text-muted-foreground">Entity Constitution</p>
                        <p className="font-semibold mt-0.5">{gstinCheck.entityType}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-card border">
                        <p className="text-xs text-muted-foreground">Reg. Entity #</p>
                        <p className="font-mono font-semibold mt-0.5">#{gstinCheck.registrationCount} in State</p>
                      </div>
                    </div>
                  )}

                  {gstinCheck.valid && onCreatePartyFromGstin && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t items-end">
                      <div className="flex-1 w-full space-y-1">
                        <Label className="text-xs">Trade / Legal Name for 1-Click Add</Label>
                        <Input
                          value={quickName}
                          onChange={(e) => setQuickName(e.target.value)}
                          placeholder="Enter customer or vendor business name..."
                        />
                      </div>
                      <Button
                        type="button"
                        onClick={() => {
                          if (!quickName.trim()) {
                            toast({ title: 'Enter Trade Name', description: 'Please enter the business name first.', variant: 'destructive' });
                            return;
                          }
                          onCreatePartyFromGstin({
                            name: quickName.trim(),
                            gstin: gstinCheck.gstin,
                            address: gstinCheck.stateName,
                            stateName: gstinCheck.stateName,
                            stateCode: gstinCheck.stateCode,
                            pan: gstinCheck.pan,
                            type: 'client',
                          });
                          setQuickName('');
                        }}
                      >
                        <UserPlus className="h-4 w-4 mr-2" /> Add to Parties
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="hsn">
          <Card>
            <CardHeader>
              <CardTitle>HSN &amp; SAC Code Finder</CardTitle>
              <CardDescription>Search Indian GST Harmonized System (HSN) and Service Accounting (SAC) codes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={hsnQuery}
                    onChange={(e) => setHsnQuery(e.target.value)}
                    placeholder="Search by HSN/SAC code, product, or service (e.g. laptop, 9983, cement, textile)..."
                    className="pl-9"
                  />
                </div>
                <div className="flex gap-1 bg-muted p-1 rounded-lg">
                  {(['ALL', 'HSN', 'SAC'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setHsnTypeFilter(t)}
                      className={`px-3 py-1.5 rounded text-xs font-medium transition ${
                        hsnTypeFilter === t ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border rounded-xl overflow-hidden max-h-[420px] overflow-y-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/60 border-b sticky top-0">
                    <tr>
                      <th className="p-3 font-medium">Code</th>
                      <th className="p-3 font-medium">Type</th>
                      <th className="p-3 font-medium">Category</th>
                      <th className="p-3 font-medium">Description</th>
                      <th className="p-3 font-medium text-right">GST %</th>
                      <th className="p-3 font-medium text-right">Copy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredHsn.map((row) => (
                      <tr key={row.code} className="hover:bg-muted/40">
                        <td className="p-3 font-mono font-bold text-primary">{row.code}</td>
                        <td className="p-3">
                          <Badge variant={row.type === 'HSN' ? 'secondary' : 'outline'}>{row.type}</Badge>
                        </td>
                        <td className="p-3 text-xs text-muted-foreground">{row.category}</td>
                        <td className="p-3">{row.description}</td>
                        <td className="p-3 text-right font-mono font-semibold">{row.gstRate}%</td>
                        <td className="p-3 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              navigator.clipboard.writeText(row.code);
                              toast({ title: `Copied ${row.code}`, description: `${row.description} (${row.gstRate}% GST)` });
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
