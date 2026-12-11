import { NextResponse } from '../../../next-response.ts';
import { z } from 'zod';
import { INDIAN_STATE_CODES, validateGSTIN, type GstinInspection, type GstinPortalLookupResult, type PartyRegistrationType } from '../../../../src/lib/gst-tools.ts';
import { checkRateLimit } from '../../../utils/rate-limit.ts';

const lookupSchema = z.object({
  gstin: z.string().trim().min(15).max(15),
  provider: z.enum(['auto', 'gstincheck', 'appyflow', 'sandbox', 'custom_api']).optional(),
  apiKey: z.string().trim().max(300).optional(),
  apiSecret: z.string().trim().max(300).optional(),
  customUrl: z.string().trim().max(500).optional(),
});

function toCleanTitleCase(value: unknown): string {
  const str = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!str) return '';
  // GSTN frequently returns ALL CAPS strings; convert ALL-CAPS words to Title Case cleanly.
  const isMostlyUpper = str === str.toUpperCase() && /[A-Z]/.test(str);
  if (!isMostlyUpper) return str;
  const keepUpper = new Set(['LLP', 'PVT', 'LTD', 'HUF', 'SEZ', 'OPC', 'GST', 'II', 'III', 'IV', 'CO', 'HP']);
  return str
    .split(' ')
    .map((word) => {
      const bare = word.replace(/[^A-Z0-9]/g, '');
      if (keepUpper.has(bare) && bare.length <= 4 && !['LTD', 'PVT', 'CO'].includes(bare)) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function mapRegistrationType(rawDty: unknown): PartyRegistrationType {
  const s = String(rawDty ?? '').toLowerCase();
  if (s.includes('composition')) return 'Composition';
  if (s.includes('sez')) return 'Regular-SEZ';
  if (s.includes('embassy') || s.includes('un body') || s.includes('uin')) return 'Regular-Embassy/UN Body';
  if (s.includes('deemed')) return 'Regular - Deemed Exporter';
  if (s.includes('unregistered')) return 'Unregistered';
  return 'Regular';
}

function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === '::1' ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function extractAddressParts(payload: Record<string, any>, fallbackStateName: string) {
  const pradrAddr = payload?.pradr?.addr && typeof payload.pradr.addr === 'object' ? payload.pradr.addr : null;
  const principalAddr = payload?.principal_address && typeof payload.principal_address === 'object' ? payload.principal_address : null;
  const directAddrObj = payload?.address && typeof payload.address === 'object' ? payload.address : null;
  const addrObj = pradrAddr || directAddrObj || principalAddr || {};

  const bno = toCleanTitleCase(addrObj.bno || '');
  const bnm = toCleanTitleCase(addrObj.bnm || '');
  const flno = toCleanTitleCase(addrObj.flno || '');
  const st = toCleanTitleCase(addrObj.st || '');
  const loc = toCleanTitleCase(addrObj.loc || addrObj.location || '');
  const dst = toCleanTitleCase(addrObj.dst || addrObj.district || '');
  const rawCity = toCleanTitleCase(addrObj.city || payload.city || dst || loc || '');
  const rawPin = String(addrObj.pncd || payload.pincode || '').replace(/\D/g, '').slice(0, 6);
  const rawState = toCleanTitleCase(addrObj.stcd || addrObj.state || payload.stateName || payload.state || fallbackStateName);

  const line1Parts = [bno, flno, bnm, st].filter(Boolean);
  let address1 = toCleanTitleCase(payload.address1 || '') || line1Parts.slice(0, 3).join(' ').trim();
  let address2 = toCleanTitleCase(payload.address2 || '') || (line1Parts.length > 3 ? line1Parts.slice(3).join(' ') : st && !address1.includes(st) ? st : '');
  const landmark = toCleanTitleCase(payload.landmark || '') || loc || '';

  if (!address1 && typeof payload?.address === 'string') {
    const parts = payload.address.split(',').map((s: string) => toCleanTitleCase(s)).filter(Boolean);
    address1 = parts[0] || '';
    address2 = address2 || parts[1] || '';
  }
  if (!address1 && typeof payload?.pradr?.adr === 'string') {
    const parts = payload.pradr.adr.split(',').map((s: string) => toCleanTitleCase(s)).filter(Boolean);
    address1 = parts.slice(0, 2).join(', ');
    address2 = address2 || parts.slice(2, 4).join(', ');
  }

  if (!address2 && landmark) {
    address2 = landmark;
  }

  return {
    address1: address1.trim(),
    address2: address2.trim(),
    landmark: (landmark && landmark !== rawCity ? landmark : dst && dst !== rawCity ? dst : loc).trim(),
    city: rawCity.trim(),
    pincode: rawPin,
    stateName: rawState || fallbackStateName,
  };
}

function normalizeTaxpayerPayload(
  raw: Record<string, any>,
  check: GstinInspection,
  source: GstinPortalLookupResult['source'],
): GstinPortalLookupResult | null {
  const node =
    raw?.taxpayerInfo ||
    raw?.gstapicall_data ||
    raw?.data?.data ||
    raw?.data ||
    raw;

  if (!node || typeof node !== 'object') return null;

  const legalName = toCleanTitleCase(
    node.lgnm || node.legal_name || node.legalName || node.cmpname || node.name || '',
  );
  const tradeName = toCleanTitleCase(node.tradeNam || node.trade_name || node.tradeName || '');
  if (!legalName && !tradeName) return null;

  const resolvedState =
    INDIAN_STATE_CODES[check.stateCode] || check.stateName;
  const addr = extractAddressParts(node, resolvedState);
  const displayCompany = legalName || tradeName;
  const contactPerson = tradeName || legalName;

  const fullAddress = [
    addr.address1,
    addr.address2,
    addr.landmark,
    addr.city,
    addr.stateName || resolvedState,
    addr.pincode,
  ]
    .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
    .join(', ');

  return {
    found: true,
    source,
    gstin: check.gstin,
    legalName: displayCompany,
    tradeName: tradeName || undefined,
    contactPerson,
    pan: check.pan,
    stateCode: check.stateCode,
    stateName: addr.stateName || resolvedState,
    registrationType: mapRegistrationType(node.dty || node.taxpayer_type || node.registrationType),
    status: toCleanTitleCase(node.sts || node.status_text || (node.status === 1 ? 'Active' : node.status) || 'Active'),
    registrationDate: String(node.rgdt || node.regStartDate || node.date_of_registration || ''),
    constitutionOfBusiness: toCleanTitleCase(node.ctb || node.constitution_of_business || check.entityType),
    natureOfBusiness: Array.isArray(node.nba) ? node.nba.map((x: unknown) => toCleanTitleCase(x)).filter(Boolean) : undefined,
    address1: addr.address1,
    address2: addr.address2,
    landmark: addr.landmark,
    city: addr.city,
    pincode: addr.pincode,
    country: 'India',
    fullAddress,
  };
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function tryAppyFlow(gstin: string, keySecret: string, check: GstinInspection): Promise<GstinPortalLookupResult | null> {
  const url = `https://appyflow.in/api/verifyGST?gstNo=${encodeURIComponent(gstin)}&key_secret=${encodeURIComponent(keySecret)}`;
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const json = await res.json();
  if (json?.error) return null;
  return normalizeTaxpayerPayload(json, check, 'appyflow');
}

async function tryGstinCheck(gstin: string, apiKey: string, check: GstinInspection): Promise<GstinPortalLookupResult | null> {
  const url = `https://sheet.gstincheck.co.in/check/${encodeURIComponent(apiKey)}/${encodeURIComponent(gstin)}`;
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const json = await res.json();
  if (json?.flag === false || json?.success === false) return null;
  return normalizeTaxpayerPayload(json, check, 'gstincheck');
}

async function trySandbox(gstin: string, apiKey: string, apiSecret: string, check: GstinInspection): Promise<GstinPortalLookupResult | null> {
  const authRes = await fetchWithTimeout('https://api.sandbox.co.in/authenticate', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'x-api-secret': apiSecret,
      'x-api-version': '1.0',
      'Content-Type': 'application/json',
    },
  });
  if (!authRes.ok) return null;
  const authJson = await authRes.json();
  const accessToken = authJson?.access_token || authJson?.data?.access_token;
  if (!accessToken) return null;

  const verifyRes = await fetchWithTimeout('https://api.sandbox.co.in/gst/compliance/public/gstin/verify', {
    method: 'POST',
    headers: {
      Authorization: accessToken,
      'x-api-key': apiKey,
      'x-api-version': '1.0',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ gstin }),
  });
  if (!verifyRes.ok) return null;
  const verifyJson = await verifyRes.json();
  return normalizeTaxpayerPayload(verifyJson, check, 'sandbox');
}

async function tryCustomApi(
  gstin: string,
  customUrl: string,
  apiKey: string | undefined,
  check: GstinInspection,
): Promise<GstinPortalLookupResult | null> {
  if (!isSafeHttpsUrl(customUrl)) return null;
  const targetUrl = customUrl.includes('{gstin}')
    ? customUrl.replace(/\{gstin\}/g, encodeURIComponent(gstin))
    : `${customUrl}${customUrl.includes('?') ? '&' : '?'}gstin=${encodeURIComponent(gstin)}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) {
    headers['x-api-key'] = apiKey;
    headers['Authorization'] = `Bearer ${apiKey}`;
  }
  const res = await fetchWithTimeout(targetUrl, { headers });
  if (!res.ok) return null;
  const json = await res.json();
  return normalizeTaxpayerPayload(json, check, 'custom_api');
}

async function performLookup(params: z.infer<typeof lookupSchema>) {
  const check = validateGSTIN(params.gstin);
  if (!check.valid) {
    return NextResponse.json(
      { found: false, valid: false, error: check.error || 'Invalid 15-character GSTIN format.' },
      { status: 400 },
    );
  }

  const provider = params.provider || 'auto';
  const appyKey =
    (provider === 'appyflow' && params.apiKey) ||
    (provider === 'auto' && params.apiKey && process.env.APPYFLOW_KEY_SECRET ? params.apiKey : '') ||
    process.env.APPYFLOW_KEY_SECRET ||
    '';
  const gstinCheckKey =
    (provider === 'gstincheck' && params.apiKey) ||
    process.env.GSTINCHECK_API_KEY ||
    '';
  const sandboxKey =
    (provider === 'sandbox' && params.apiKey) ||
    process.env.SANDBOX_API_KEY ||
    '';
  const sandboxSecret =
    (provider === 'sandbox' && params.apiSecret) ||
    process.env.SANDBOX_API_SECRET ||
    '';
  const customUrl =
    (provider === 'custom_api' && params.customUrl) ||
    process.env.GST_LOOKUP_API_URL ||
    '';
  const customKey =
    (provider === 'custom_api' && params.apiKey) ||
    process.env.GST_LOOKUP_API_KEY ||
    '';

  const attempts: Array<() => Promise<GstinPortalLookupResult | null>> = [];
  if (provider === 'gstincheck' && gstinCheckKey) attempts.push(() => tryGstinCheck(check.gstin, gstinCheckKey, check));
  else if (provider === 'appyflow' && appyKey) attempts.push(() => tryAppyFlow(check.gstin, appyKey, check));
  else if (provider === 'sandbox' && sandboxKey && sandboxSecret) attempts.push(() => trySandbox(check.gstin, sandboxKey, sandboxSecret, check));
  else if (provider === 'custom_api' && customUrl) attempts.push(() => tryCustomApi(check.gstin, customUrl, customKey, check));
  else {
    if (gstinCheckKey) attempts.push(() => tryGstinCheck(check.gstin, gstinCheckKey, check));
    if (appyKey) attempts.push(() => tryAppyFlow(check.gstin, appyKey, check));
    if (sandboxKey && sandboxSecret) attempts.push(() => trySandbox(check.gstin, sandboxKey, sandboxSecret, check));
    if (customUrl) attempts.push(() => tryCustomApi(check.gstin, customUrl, customKey, check));
  }

  for (const attempt of attempts) {
    try {
      const result = await attempt();
      if (result?.found) {
        return NextResponse.json(result);
      }
    } catch {
      // Try next provider cleanly
    }
  }

  const hasConfiguredProvider = attempts.length > 0;
  return NextResponse.json({
    found: false,
    needsApiKey: !hasConfiguredProvider,
    source: 'local_checksum',
    gstin: check.gstin,
    pan: check.pan,
    stateCode: check.stateCode,
    stateName: check.stateName,
    country: 'India',
    registrationType: 'Regular',
    constitutionOfBusiness: check.entityType,
    message: hasConfiguredProvider
      ? 'GSTIN not found or provider returned empty details. State and PAN were auto-filled locally.'
      : 'Connect a GST Verification API Key (GSTINCheck / AppyFlow / Sandbox / Custom GSP) for instant legal name & address lookup. State & PAN auto-filled locally.',
  } satisfies GstinPortalLookupResult);
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rateLimit = await checkRateLimit(ip, 'gst_lookup', 40, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded. Please wait a moment and retry.' }, { status: 429 });
    }

    const rawBody = await request.json();
    const parsed = lookupSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join(', ') },
        { status: 400 },
      );
    }
    return await performLookup(parsed.data);
  } catch (error: any) {
    console.error('Error in /api/gst/lookup:', error);
    return NextResponse.json({ error: error?.message || 'Failed to look up GSTIN.' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const gstin = (searchParams.get('gstin') || '').trim();
  const parsed = lookupSchema.safeParse({ gstin });
  if (!parsed.success) {
    return NextResponse.json({ error: 'Valid 15-character gstin query parameter required.' }, { status: 400 });
  }
  return await performLookup(parsed.data);
}
