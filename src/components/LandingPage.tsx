import React, { useState } from 'react';
import { Button } from './ui/button';
import {
  CheckCircle2, BookOpen, FileText, LayoutDashboard, Shield,
  Star, QrCode, Users, Layers, Calculator, Sparkles, ArrowRight, PhoneCall
} from 'lucide-react';
import { FreeGstTools } from './gst/FreeGstTools';

interface LandingPageProps {
  onLoginClick: () => void;
}

const FEATURE_CATEGORIES = [
  {
    title: 'Billing & 15+ Templates',
    icon: FileText,
    items: ['GST & Non-GST Invoices', '15+ A4, A5 & Thermal POS Templates', 'UPI QR Code on Invoices', 'Export & SEZ Zero-Rated Invoices', 'Convert Quotation -> Invoice in 1 Click', 'AI Purchase Bill Import'],
  },
  {
    title: 'GST Compliance',
    icon: QrCode,
    items: ['1-Click E-Invoice (IRN & QR)', '1-Click E-Way Bill + NIC JSON', 'GSTR-1, GSTR-2B & GSTR-3B Reports', 'HSN/SAC Code Validation', '1-Click GSTIN Auto-Fill', 'Audit Trail & Digital Signature'],
  },
  {
    title: 'Documents & Letters',
    icon: BookOpen,
    items: ['Quotations & Proforma Invoices', 'Delivery Challan & Job Work', 'Sales Orders & Purchase Orders', 'Credit & Debit Notes', 'Packing Lists & Shipping Labels', 'Printable Business Letters'],
  },
  {
    title: 'Inventory, Batch & BOM',
    icon: Layers,
    items: ['Real-Time Stock & Low Stock Alerts', 'Batch, Expiry, Size & Color Tracking', 'Serial Number & Warranty Tracking', 'Bill of Materials (BOM) Assembly', 'Tiered Price Lists (Retail/Wholesale)', 'Barcode & SKU Label Printing'],
  },
  {
    title: 'Payments, Khata & Banking',
    icon: LayoutDashboard,
    items: ['Multi-Ledger Cash & Bank Khata', 'Inward & Outward Payment Receipts', 'Advance Payment Adjustment', 'WhatsApp & Email Payment Reminders', 'CTS-2010 Cheque Printing', 'Tally XML & Excel Export'],
  },
  {
    title: 'Team, Roles & Go Drive',
    icon: Users,
    items: ['Up to 10 Staff Accounts', 'View/Add/Edit/Remove Permission Matrix', 'Working Hours Time-Based Access', 'Activity Logs & Login Device Logs', 'Go Drive Document Vault', 'Multi-Branch Cloud Sync & Backup'],
  },
];

export function LandingPage({ onLoginClick }: LandingPageProps) {
  const [showTools, setShowTools] = useState(false);

  return (
    <div className="min-h-screen bg-[#fafbfc] font-sans text-sand-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-sand-200">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 max-w-7xl mx-auto">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-md">
              <span className="text-xl font-extrabold text-white">₹</span>
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight text-[#1a2b3b]">RupeeLedger</span>
              <span className="ml-2 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                GST Bill Pro
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-sand-600">
            <a href="#features" className="hover:text-emerald-700">Features</a>
            <a href="#gst-tools" onClick={() => setShowTools(true)} className="hover:text-emerald-700">Free GST Tools</a>
            <a href="#pricing" className="hover:text-emerald-700">Pricing</a>
            <a href="#formats" className="hover:text-emerald-700">Document Formats</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={onLoginClick} className="border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-semibold">
              Login
            </Button>
            <Button onClick={onLoginClick} className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-5">
              Start Free
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-[#047857] via-[#059669] to-[#1B3A5F] text-white py-20 px-4">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-6">
              <Shield className="h-3.5 w-3.5" />
              <span>ISO-Grade Security · Built for Indian MSMEs &amp; CA Practices</span>
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tight mb-5">
              Complete GST Billing, Inventory, Khata &amp; E-Invoicing Software
            </h1>
            <p className="text-base md:text-lg text-emerald-50/90 mb-8 leading-relaxed">
              Create GST invoices, E-Way bills, E-Invoices (IRN + QR), quotations, purchase bills, manage batch/serial stock, staff permissions, and cash ledgers — online &amp; offline.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <Button onClick={onLoginClick} size="lg" className="bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold h-12 px-7">
                CREATE YOUR FREE ACCOUNT <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
              <Button
                onClick={() => {
                  setShowTools(true);
                  document.getElementById('gst-tools')?.scrollIntoView({ behavior: 'smooth' });
                }}
                variant="secondary"
                size="lg"
                className="bg-white/15 hover:bg-white/25 text-white border border-white/20 h-12 px-6"
              >
                <Calculator className="h-4 w-4 mr-2" /> Try Free GST Tools
              </Button>
            </div>
            <div className="flex flex-wrap gap-5 text-xs text-emerald-100 font-medium">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-amber-300" /> Lifetime Free Plan</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-amber-300" /> 15+ Invoice Templates</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-amber-300" /> WhatsApp &amp; UPI QR Ready</span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <span className="font-bold text-sm">Live Business Workspace Preview</span>
              <span className="text-xs px-2 py-0.5 rounded bg-emerald-400/20 text-emerald-100">F.Y. 2026-27</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-white/10">
                <div className="text-xs text-emerald-100">Monthly Sales</div>
                <div className="text-xl font-mono font-bold mt-1">₹14,82,500</div>
                <div className="text-[11px] text-emerald-200 mt-0.5">+18.4% vs last month</div>
              </div>
              <div className="p-3.5 rounded-xl bg-white/10">
                <div className="text-xs text-emerald-100">GST ITC Eligible</div>
                <div className="text-xl font-mono font-bold mt-1">₹1,42,300</div>
                <div className="text-[11px] text-amber-200 mt-0.5">GSTR-2B Reconciled</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-lg bg-white/10"><QrCode className="h-4 w-4 mx-auto mb-1 text-amber-300" />1-Click IRN</div>
              <div className="p-2.5 rounded-lg bg-white/10"><FileText className="h-4 w-4 mx-auto mb-1 text-emerald-300" />E-Way Bill</div>
              <div className="p-2.5 rounded-lg bg-white/10"><Sparkles className="h-4 w-4 mx-auto mb-1 text-sky-300" />AI Bill Import</div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section id="features" className="py-20 px-4 max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <h2 className="text-3xl md:text-4xl font-extrabold text-[#1a2b3b] mb-3">
            All-in-One GST Billing, Accounting &amp; Inventory Suite
          </h2>
          <p className="text-sand-600 max-w-2xl mx-auto">
            Every workflow from quotation to GST return filing, barcode billing, staff permission matrices, and cheque printing in one platform.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURE_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <div key={cat.title} className="bg-white p-6 rounded-2xl border border-sand-200 shadow-sm hover:shadow-md transition">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-[#1a2b3b]">{cat.title}</h3>
                </div>
                <ul className="space-y-2 text-sm text-sand-600">
                  {cat.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Free GST Tools right on Landing Page */}
      <section id="gst-tools" className="py-16 px-4 bg-white border-y border-sand-200">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-[#1a2b3b]">Free GST Tools</h2>
              <p className="text-sand-600 text-sm">Use our GST Calculator, GSTIN Validator, and HSN/SAC Finder right here without signing up.</p>
            </div>
            <Button variant="outline" onClick={() => setShowTools(!showTools)}>
              {showTools ? 'Hide Tools' : 'Open Free GST Tools'}
            </Button>
          </div>
          {showTools && <FreeGstTools />}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 px-4 max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-extrabold text-[#1a2b3b] mb-3">Simple, Transparent Pricing</h2>
          <p className="text-sand-600">Start free forever or unlock all Pro capabilities with an Annual Pro key.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="p-8 rounded-2xl border border-sand-200 bg-white flex flex-col">
            <h3 className="text-xl font-bold">Lifetime Free</h3>
            <div className="text-4xl font-extrabold my-4">₹0 <span className="text-sm font-normal text-sand-500">/ forever</span></div>
            <ul className="space-y-2.5 text-sm text-sand-600 mb-8 flex-1">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Sales &amp; Purchase Invoices (up to 3,000 docs/yr)</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Customer, Vendor &amp; Inventory Management</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Payment Receipts, Ledgers &amp; WhatsApp Share</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Offline + Multi-Device Browser Storage</li>
            </ul>
            <Button onClick={onLoginClick} variant="outline" className="w-full h-11 font-semibold">Start Free Now</Button>
          </div>

          <div className="p-8 rounded-2xl border-2 border-emerald-600 bg-white shadow-lg flex flex-col relative">
            <span className="absolute -top-3 right-6 bg-amber-400 text-slate-950 text-xs font-extrabold px-3 py-1 rounded-full flex items-center gap-1">
              <Star className="h-3 w-3 fill-current" /> MOST POPULAR
            </span>
            <h3 className="text-xl font-bold text-emerald-800">Pro Business Suite</h3>
            <div className="text-4xl font-extrabold my-4">₹1,499 <span className="text-sm font-normal text-sand-500">/ year + GST</span></div>
            <ul className="space-y-2.5 text-sm text-sand-600 mb-8 flex-1">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> 15,000 Docs/Yr · 15+ Templates &amp; Thermal POS</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> 1-Click E-Invoice (IRN), E-Way Bill &amp; AI Import</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Batch, Serial, BOM, Price Lists &amp; Barcode Printing</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> 10 Staff Accounts, Permission Matrix &amp; Go Drive</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Tally XML Export, Cheque Printing &amp; Cloud Sync</li>
            </ul>
            <Button onClick={onLoginClick} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
              Start 30-Day Free Trial
            </Button>
          </div>
        </div>
      </section>

      {/* Footer with Document Formats */}
      <footer id="formats" className="bg-[#0f172a] text-slate-300 py-12 px-4">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 text-sm">
          <div>
            <div className="font-extrabold text-white text-lg mb-2">RupeeLedger GST Pro</div>
            <p className="text-xs text-slate-400">
              Complete Indian GST billing, khata ledger, inventory &amp; compliance workspace.
            </p>
          </div>
          <div>
            <div className="font-bold text-white mb-2">Document Formats</div>
            <ul className="space-y-1 text-xs text-slate-400">
              <li>GST Tax Invoice &amp; Thermal POS</li>
              <li>Quotation &amp; Proforma Invoice</li>
              <li>Delivery Challan &amp; Job Work</li>
              <li>Export &amp; SEZ Zero-Rated Invoice</li>
              <li>Credit &amp; Debit Notes</li>
            </ul>
          </div>
          <div>
            <div className="font-bold text-white mb-2">Free GST Utilities</div>
            <ul className="space-y-1 text-xs text-slate-400">
              <li>GST Inclusive / Exclusive Calculator</li>
              <li>15-Digit GSTIN Checksum Validator</li>
              <li>HSN &amp; SAC Rate Finder</li>
              <li>GSTR-1 / 2B / 3B &amp; Tally Export</li>
            </ul>
          </div>
          <div>
            <div className="font-bold text-white mb-2">Support</div>
            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <PhoneCall className="h-3.5 w-3.5 text-emerald-400" /> +91 97913 35351 · L. Ashok Kumar, Coimbatore
            </p>
            <p className="text-xs text-slate-500 mt-4">© {new Date().getFullYear()} RupeeLedger. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
