import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { useQueryClient } from '@tanstack/react-query';
import { showToast, storeApi, useAuth } from '@tgc/core';
import { ActionButton, Body, Button, Card, Input, Title, colors, fonts, Toggle as Switch } from '@tgc/ui';

const DRAFT_KEY = 'tgc_vendor_draft_v1';
const validatePAN = (v: string) => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test((v || '').toUpperCase());
const validateGST = (v: string) => !v || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test((v || '').toUpperCase());
const validateIFSC = (v: string) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test((v || '').toUpperCase());
const genId = () => 'TGC-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const today = () => new Date().toISOString().slice(0, 10);
const CITIES = ['Mumbai', 'Delhi', 'Gurgaon', 'Chennai'];
const DAYS = [1, 2, 3, 5, 7, 10, 14];
const BUSINESS_TYPES = [
  ['sole_proprietor', 'Sole Proprietor'], ['partnership', 'Partnership Firm'], ['pvt_ltd', 'Private Limited'], ['llp', 'LLP'], ['individual', 'Individual'],
];
const METHODS: Record<string, { label: string; sub: string }> = {
  reporting_app: { label: 'Install our Shopify app (recommended)', sub: 'Exports your products to your own Google Sheet; we read it every 30 minutes.' },
  shopify_website: { label: 'Sync from my Shopify website', sub: 'We read your public store every 6 hours (needs your permission).' },
  website_offline: { label: "We'll build a CSV from your website", sub: 'Our team prepares a CSV for you to check and upload (needs your permission).' },
  csv: { label: 'Upload a CSV', sub: 'You upload a spreadsheet of your products.' },
};
const STEPS = ['Brand & contact', 'Fulfilment', 'Business', 'Bank', 'Review'];

type D = Record<string, any>;
const fresh = (): D => ({
  vendorId: genId(), currency: 'INR', apiVersion: '2025-04', billingCountry: 'India',
  processingDays: '3', oosMode: 'hide', createdAt: today(), websites: [{ url: '' }],
});

function methodsFor(d: D): string[] {
  const sites = (d.websites || []).filter((w: any) => (w.url || '').trim());
  if (sites.some((w: any) => w.is_shopify === true)) return ['reporting_app', 'shopify_website', 'csv'];
  if (sites.length) return ['website_offline', 'csv'];
  return ['csv'];
}
function catalogueChecks(d: D) {
  const sites = (d.websites || []).filter((w: any) => (w.url || '').trim());
  const src = d.catalogueSource;
  const c: { label: string; ok: boolean }[] = [];
  if (sites.length) c.push({ label: 'Say whether each website is Shopify', ok: sites.every((w: any) => w.is_shopify === true || w.is_shopify === false) });
  c.push({ label: 'Choose a catalogue method', ok: methodsFor(d).includes(src) });
  if (src === 'reporting_app') c.push({ label: 'Link your Google Sheet (or link later)', ok: !!(d.sheetVerified || d.sheetLinkLater) });
  if (src === 'shopify_website' || src === 'website_offline') c.push({ label: 'Give website permission', ok: !!d.websiteConsent });
  return c;
}

function Choice({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ borderWidth: 1, borderColor: on ? colors.ink : '#ddd', borderRadius: 10, padding: 12, marginBottom: 8, backgroundColor: on ? '#fff' : 'transparent' }}>
      <Body style={{ fontWeight: on ? '700' : '500' }}>{label}</Body>
      {sub ? <Body muted style={{ fontSize: 12, marginTop: 2 }}>{sub}</Body> : null}
    </Pressable>
  );
}
function Chips({ items, isOn, onToggle }: { items: { v: string; l: string }[]; isOn: (v: string) => boolean; onToggle: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
      {items.map((i) => (
        <Pressable key={i.v} onPress={() => onToggle(i.v)} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: isOn(i.v) ? colors.ink : '#ccc', backgroundColor: isOn(i.v) ? colors.ink : 'transparent' }}>
          <Body style={{ color: isOn(i.v) ? '#fff' : colors.ink }}>{i.l}</Body>
        </Pressable>
      ))}
    </View>
  );
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 12 }}>
      <Body style={{ flex: 1 }}>{label}</Body>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [d, setD] = useState<D>(fresh());
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const hydrated = useRef(false);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ifscMsg, setIfscMsg] = useState<{ ok: boolean; msg: string } | null>(null);
  const [linkMsg, setLinkMsg] = useState<{ ok: boolean; msg: string } | null>(null);
  const [terms, setTerms] = useState('');
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState(false);
  const scroll = useRef<any>(null);

  useEffect(() => {
    // Load once: submitting changes user.vendor_id, which must not re-create the cleared draft.
    if (hydrated.current) return;
    (async () => {
      let draft: D | null = null;
      try {
        const s = await AsyncStorage.getItem(DRAFT_KEY);
        draft = s ? JSON.parse(s) : null;
      } catch { /* ignore bad draft */ }
      // A draft for some other vendor can't be saved by a linked account.
      if (user?.vendor_id && draft?.vendorId !== user.vendor_id) draft = null;
      if (user?.vendor_id) {
        try {
          const v: any = await storeApi.vendor(user.vendor_id);
          // Every saved column the server would overwrite on the next draft save must be carried here.
          const saved: D = {
            vendorId: v.id,
            createdAt: v.created_at ?? today(),
            storeUrl: v.store_url ?? undefined,
            plan: v.plan ?? undefined,
            currency: v.currency ?? 'INR',
            apiVersion: v.api_version ?? '2025-04',
            oosMode: v.oos_mode ?? 'hide',
            stripeConnected: !!v.stripe_connected,
            stripeAccountId: v.stripe_account_id ?? undefined,
            accountType: v.account_type ?? undefined,
            categories: v.categories ?? [],
            skuCount: v.sku_count ?? undefined,
            priceRange: v.price_range ?? undefined,
            shippingRegion: v.shipping_region ?? undefined,
            driveUrl: v.drive_url ?? undefined,
            fulfillmentWebhook: v.fulfillment_webhook ?? undefined,
            brandName: v.brand_name ?? '',
            fullLegalName: v.full_legal_name ?? '',
            logoUrl: v.logo_url ?? '',
            instagramHandle: v.instagram_handle ?? '',
            contactName: v.contact_name ?? '',
            contactEmail: v.contact_email ?? user.email ?? '',
            contactPhone: v.contact_phone ?? '',
            notifyEmail: v.notify_email ?? '',
            acceptsCustomOrders: !!v.accepts_custom_orders,
            acceptsCustomerQueries: !!v.accepts_customer_queries,
            websites: v.websites?.length ? v.websites : [{ url: v.store_url ?? '' }],
            catalogueSource: v.catalogue_source ?? '',
            sheetUrl: v.sheet_url ?? '',
            sheetVerified: !!v.sheet_destination_id,
            websiteConsent: !!v.website_consent_at,
            processingDays: String(v.processing_days ?? '3'),
            warehouseCities: v.warehouse_cities ?? [],
            acceptsReturns: !!v.accepts_returns,
            returnDays: v.return_days ?? '',
            returnsEmail: v.returns_email ?? '',
            returnsPhone: v.returns_phone ?? '',
            lowStockAlerts: !!v.low_stock_alerts,
            billingStreet: v.billing_street ?? '',
            billingCity: v.billing_city ?? '',
            billingState: v.billing_state ?? '',
            billingPin: v.billing_pin ?? '',
            billingCountry: v.billing_country ?? 'India',
            pan: v.pan ?? '',
            gst: v.gst ?? '',
            businessType: v.business_type ?? '',
            bankName: v.bank_name ?? '',
            hasAccountName: !!v.has_account_name,
            hasAccountNumber: !!v.has_account_number,
            hasIfsc: !!v.has_ifsc,
            cancelledChequeUrl: v.cancelled_cheque_url ?? '',
          };
          // Unsynced local edits win; the creation date stays the server's.
          setD({ ...fresh(), ...saved, ...draft, createdAt: saved.createdAt });
          if (v.onboarding_stage >= 1 && v.onboarding_stage <= 5) setStep(v.onboarding_stage - 1);
        } catch {
          // Starting blank here would overwrite (or fail against) the saved registration.
          if (!draft) return setLoadFailed(true);
          setD({ ...fresh(), ...draft });
        }
      } else {
        setD({ ...fresh(), contactEmail: user?.email ?? '', ...draft });
      }
      hydrated.current = true;
      setLoaded(true);
    })();
  }, [user?.email, user?.vendor_id, attempt]);
  useEffect(() => { if (loaded) void AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(d)); }, [d, loaded]);
  useEffect(() => { if (step === 4 && !terms) storeApi.page('terms-of-service').then((p) => setTerms(String(p.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())).catch(() => setTerms('Could not load the terms. Check your connection.')); }, [step, terms]);

  const set = useCallback((k: string, v: any) => setD((p) => ({ ...p, [k]: v })), []);
  const setSite = (i: number, patch: D) => setD((p) => {
    const w = [...(p.websites || [])];
    w[i] = { ...w[i], ...patch };
    return { ...p, websites: w, storeUrl: (i === 0 && 'url' in patch ? patch.url : (w[0]?.url || p.storeUrl)), websiteConsent: false };
  });

  const detect = async (i: number) => {
    const url = (d.websites?.[i]?.url || '').trim();
    if (url.length < 4 || d.websites[i].is_shopify_manual) return;
    if (/myshopify\.com/i.test(url)) return setSite(i, { is_shopify: true });
    try {
      const j = await storeApi.detectPlatform(url);
      if (j?.isShopify === true) setSite(i, { is_shopify: true });
    } catch { /* leave unanswered */ }
  };
  const checkLink = async () => {
    const url = (d.sheetUrl || '').trim();
    if (!url) return;
    setLinkMsg({ ok: true, msg: 'Checking…' });
    try {
      const j = await storeApi.checkSheetLink(url);
      set('sheetVerified', true);
      setLinkMsg({ ok: true, msg: `We can read "${j.name}".` });
    } catch (e: any) { set('sheetVerified', false); setLinkMsg({ ok: false, msg: e?.message || "We couldn't open that link." }); }
  };
  const lookupIfsc = async () => {
    const code = (d.ifsc || '').toUpperCase();
    if (!validateIFSC(code)) return setIfscMsg(code ? { ok: false, msg: 'Invalid format: 11 characters like HDFC0001234.' } : null);
    try {
      const r = await fetch('https://ifsc.razorpay.com/' + code);
      if (!r.ok) return setIfscMsg({ ok: false, msg: 'IFSC not found. Please double-check.' });
      const i = await r.json();
      set('bankName', i.BANK);
      setIfscMsg({ ok: true, msg: `${i.BANK} — ${i.BRANCH}, ${i.CITY}` });
    } catch { setIfscMsg({ ok: false, msg: 'Could not verify IFSC (network error).' }); }
  };

  const problems = (s: number): string[] => {
    const p: string[] = [];
    if (s === 0) {
      if (!d.contactName) p.push('Contact name is required.');
      if (!/^\S+@\S+\.\S+$/.test(d.contactEmail || '')) p.push('A valid contact email is required.');
      if (!d.contactPhone) p.push('Contact phone is required.');
      if (!d.brandName) p.push('Brand name is required.');
      if (!d.fullLegalName) p.push('Full legal business name is required.');
      catalogueChecks(d).filter((c) => !c.ok).forEach((c) => p.push(c.label + '.'));
    }
    if (s === 1) {
      if (!d.processingDays) p.push('Choose a processing time.');
      if (!(d.warehouseCities || []).length) p.push('Pick at least one warehouse city.');
    }
    if (s === 2) {
      if (!d.billingStreet) p.push('Street / building is required.');
      if (!d.billingCity) p.push('City is required.');
      if (!d.billingState) p.push('State is required.');
      if (!d.billingPin) p.push('PIN code is required.');
      if (!validatePAN(d.pan || '')) p.push('PAN must look like ABCDE1234F.');
      if (!validateGST(d.gst || '')) p.push('GST must be 15 characters like 22AAAAA0000A1Z5.');
    }
    if (s === 3) {
      // Saved bank values never come back from the server; blank keeps them.
      if (!d.accountName && !d.hasAccountName) p.push('Account holder name is required.');
      if (!d.accountNumber && !d.hasAccountNumber) p.push('Account number is required.');
      if (d.accountNumber && !/^\d{9,18}$/.test(d.accountNumber)) p.push('Account number must be 9 to 18 digits.');
      if (d.ifsc ? !validateIFSC(d.ifsc) : !d.hasIfsc) p.push('IFSC is not valid.');
    }
    return p;
  };

  const go = (n: number) => { setStep(n); setError(''); scroll.current?.scrollTo({ y: 0, animated: false }); };
  const next = () => {
    const p = problems(step);
    if (p.length) return setError(p.join('\n'));
    const nextStep = step + 1;
    // Sync unsubmitted draft server-side so cross-device resume & profile completion reminders work (#11);
    // failures stay silent because local AsyncStorage keeps the draft safe offline.
    void storeApi.saveVendor({ ...d, onboardingStage: nextStep + 1, submitted: false }).catch(() => {});
    go(nextStep);
  };

  const pickCheque = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    setBusy(true);
    try {
      await storeApi.saveVendor({ ...d, submitted: false });
      const j: any = await storeApi.uploadCheque(d.vendorId, { uri: a.uri, name: a.name, type: a.mimeType || 'application/octet-stream' });
      set('cancelledChequeUrl', j.url);
      showToast('Cheque uploaded');
    } catch (e: any) { setError(e?.message || 'Cheque upload failed.'); } finally { setBusy(false); }
  };

  const submit = async () => {
    for (let s = 0; s < 4; s++) { const p = problems(s); if (p.length) { go(s); return setError(p.join('\n')); } }
    if (!agree) return setError('Please accept the terms to submit.');
    setBusy(true); setError('');
    try {
      const final = { ...d, submitted: true, submittedAt: today() };
      await storeApi.saveVendor(final);
      if (user && !user.vendor_id) {
        try { await storeApi.linkVendor({ vendor_id: d.vendorId }); await refreshUser(); } catch { /* linked on next login */ }
      }
      await AsyncStorage.removeItem(DRAFT_KEY);
      queryClient.removeQueries({ queryKey: ['vendor-onboarding'] });
      setDone(true);
    } catch (e: any) { setError(e?.message || "We couldn't save your registration. Please try again."); } finally { setBusy(false); }
  };

  if (loadFailed && !loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.cream, justifyContent: 'center', padding: 24 }}>
        <Body style={{ marginBottom: 12 }}>We couldn't load your saved registration. Check your connection.</Body>
        <Button title="Try again" onPress={() => { setLoadFailed(false); setAttempt((n) => n + 1); }} />
      </View>
    );
  }
  if (!loaded) return null;
  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.cream, justifyContent: 'center', padding: 24 }}>
        <Title>Thank you!</Title>
        <Body muted style={{ marginVertical: 12 }}>Your registration is in. Our team will review it and set you live. You can sign in any time to check.</Body>
        <Button title="Continue" onPress={() => router.replace('/')} />
      </View>
    );
  }

  const sites: any[] = d.websites || [];
  const cm = methodsFor(d);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Body muted>Step {step + 1} of 5</Body>
        <Title style={{ marginBottom: 12 }}>{STEPS[step]}</Title>

        {step === 0 && (<>
          <Card style={{ marginBottom: 12 }}>
            <Input label="Contact name *" value={d.contactName || ''} onChangeText={(v) => set('contactName', v)} />
            <Input label="Contact email *" value={d.contactEmail || ''} onChangeText={(v) => set('contactEmail', v)} autoCapitalize="none" keyboardType="email-address" />
            <Input label="Contact phone *" value={d.contactPhone || ''} onChangeText={(v) => set('contactPhone', v)} keyboardType="phone-pad" />
            <Input label="Order notification email (optional)" value={d.notifyEmail || ''} onChangeText={(v) => set('notifyEmail', v)} autoCapitalize="none" keyboardType="email-address" />
          </Card>
          <Card style={{ marginBottom: 12 }}>
            <Input label="Brand name *" value={d.brandName || ''} onChangeText={(v) => set('brandName', v)} />
            <Input label="Full legal business name *" value={d.fullLegalName || ''} onChangeText={(v) => set('fullLegalName', v)} />
            <Input label="Logo URL (optional)" value={d.logoUrl || ''} onChangeText={(v) => set('logoUrl', v)} autoCapitalize="none" />
            <Input label="Instagram handle (optional)" value={d.instagramHandle || ''} onChangeText={(v) => set('instagramHandle', v)} autoCapitalize="none" />
            <Toggle label="I am ready to take custom orders. Only brands that tick this get bespoke gift request emails." value={!!d.acceptsCustomOrders} onChange={(v) => set('acceptsCustomOrders', v)} />
            <Toggle label="Allow customers to send pre-purchase questions about my products (customer & maker phone numbers stay private)." value={!!d.acceptsCustomerQueries} onChange={(v) => set('acceptsCustomerQueries', v)} />
          </Card>
          <Card style={{ marginBottom: 12 }}>
            <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 8 }}>Your websites</Body>
            {sites.map((w, i) => (
              <View key={i} style={{ marginBottom: 8 }}>
                <Input label={`Website ${i + 1}`} value={w.url || ''} onChangeText={(v) => setSite(i, { url: v, is_shopify: undefined, is_shopify_manual: false })} onEndEditing={() => detect(i)} autoCapitalize="none" keyboardType="url" />
                {(w.url || '').trim().length > 3 && (
                  <View style={{ marginBottom: 6 }}>
                    <Body muted style={{ fontSize: 12, marginBottom: 4 }}>Is this site built on Shopify?</Body>
                    <Chips items={[{ v: 'y', l: 'Yes' }, { v: 'n', l: 'No' }]} isOn={(v) => (v === 'y' ? w.is_shopify === true : w.is_shopify === false)} onToggle={(v) => setSite(i, { is_shopify: v === 'y', is_shopify_manual: true })} />
                  </View>
                )}
                {sites.length > 1 && <Button title="Remove website" kind="ghost" onPress={() => setD((p) => ({ ...p, websites: p.websites.filter((_: any, j: number) => j !== i) }))} />}
              </View>
            ))}
            {sites.length < 5 && <Button title="Add another website" kind="ghost" onPress={() => setD((p) => ({ ...p, websites: [...(p.websites || []), { url: '' }] }))} />}
          </Card>
          <Card style={{ marginBottom: 12 }}>
            <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 8 }}>How should we get your products?</Body>
            {cm.map((m) => <Choice key={m} label={METHODS[m].label} sub={METHODS[m].sub} on={d.catalogueSource === m} onPress={() => set('catalogueSource', m)} />)}
            {d.catalogueSource === 'reporting_app' && (<>
              <Input label="Google Sheet link" value={d.sheetUrl || ''} onChangeText={(v) => { set('sheetUrl', v); set('sheetVerified', false); }} autoCapitalize="none" />
              <Button title="Check link" kind="ghost" onPress={checkLink} />
              {linkMsg && <Body style={{ color: linkMsg.ok ? colors.ok ?? '#2a7' : colors.danger, marginVertical: 6 }}>{linkMsg.msg}</Body>}
              <Toggle label="I'll link my sheet later" value={!!d.sheetLinkLater} onChange={(v) => set('sheetLinkLater', v)} />
            </>)}
            {(d.catalogueSource === 'shopify_website' || d.catalogueSource === 'website_offline') &&
              <Toggle label="I give TGC permission to read my public website to build my catalogue." value={!!d.websiteConsent} onChange={(v) => set('websiteConsent', v)} />}
          </Card>
        </>)}

        {step === 1 && (
          <Card>
            <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 6 }}>Standard processing time (days)</Body>
            <Chips items={DAYS.map((x) => ({ v: String(x), l: String(x) }))} isOn={(v) => String(d.processingDays) === v} onToggle={(v) => set('processingDays', v)} />
            <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 6 }}>Warehouse cities *</Body>
            <Chips items={CITIES.map((c) => ({ v: c, l: c }))} isOn={(v) => (d.warehouseCities || []).includes(v)}
              onToggle={(v) => set('warehouseCities', (d.warehouseCities || []).includes(v) ? d.warehouseCities.filter((c: string) => c !== v) : [...(d.warehouseCities || []), v])} />
            <Toggle label="Accepts returns on standard (non-custom) orders?" value={d.acceptsReturns === true} onChange={(v) => set('acceptsReturns', v)} />
            {d.acceptsReturns === true && (<>
              <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 6 }}>Return window (days)</Body>
              <Chips items={[7, 10, 14, 30].map((x) => ({ v: String(x), l: String(x) }))} isOn={(v) => String(d.returnDays || '14') === v} onToggle={(v) => set('returnDays', v)} />
              <Input label="Returns email" value={d.returnsEmail || ''} onChangeText={(v) => set('returnsEmail', v)} autoCapitalize="none" keyboardType="email-address" />
              <Input label="Returns phone" value={d.returnsPhone || ''} onChangeText={(v) => set('returnsPhone', v)} keyboardType="phone-pad" />
            </>)}
            <Toggle label="Email me when stock drops below 5 units?" value={!!d.lowStockAlerts} onChange={(v) => set('lowStockAlerts', v)} />
          </Card>
        )}

        {step === 2 && (<>
          <Card style={{ marginBottom: 12 }}>
            <Input label="Street / building *" value={d.billingStreet || ''} onChangeText={(v) => set('billingStreet', v)} />
            <Input label="City *" value={d.billingCity || ''} onChangeText={(v) => set('billingCity', v)} />
            <Input label="State *" value={d.billingState || ''} onChangeText={(v) => set('billingState', v)} />
            <Input label="PIN code *" value={d.billingPin || ''} onChangeText={(v) => set('billingPin', v)} keyboardType="number-pad" />
            <Input label="Country" value={d.billingCountry || ''} onChangeText={(v) => set('billingCountry', v)} />
          </Card>
          <Card>
            <Body muted style={{ fontSize: 12, marginBottom: 8 }}>PAN is required for any payout above ₹20,000. GST is needed if you are GST-registered.</Body>
            <Input label="PAN *" value={(d.pan || '').toUpperCase()} onChangeText={(v) => set('pan', v.toUpperCase())} autoCapitalize="characters" maxLength={10} />
            {d.pan ? <Body style={{ color: validatePAN(d.pan) ? '#2a7' : colors.danger, marginBottom: 8, fontSize: 12 }}>{validatePAN(d.pan) ? 'Valid PAN format' : 'Format: 5 letters, 4 digits, 1 letter'}</Body> : null}
            <Input label="GST (optional)" value={(d.gst || '').toUpperCase()} onChangeText={(v) => set('gst', v.toUpperCase())} autoCapitalize="characters" maxLength={15} />
            {d.gst ? <Body style={{ color: validateGST(d.gst) ? '#2a7' : colors.danger, marginBottom: 8, fontSize: 12 }}>{validateGST(d.gst) ? 'Valid GST format' : 'GST: 15 characters, e.g. 22AAAAA0000A1Z5'}</Body> : null}
            <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 6 }}>Business type</Body>
            <Chips items={BUSINESS_TYPES.map(([v, l]) => ({ v, l }))} isOn={(v) => d.businessType === v} onToggle={(v) => set('businessType', d.businessType === v ? '' : v)} />
          </Card>
        </>)}

        {step === 3 && (
          <Card>
            <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 4 }}>AES / Fernet Encrypted Banking</Body>
            <Body muted style={{ fontSize: 12, marginBottom: 8 }}>Payouts are processed within 5 business days of each cycle. Your bank account number, IFSC, and holder name are encrypted at rest and used strictly for transfers.</Body>
            <Input label={d.hasAccountName && !d.accountName ? 'Account holder name (saved; type to replace)' : 'Account holder name *'} value={d.accountName || ''} onChangeText={(v) => set('accountName', v)} />
            <Input label={d.hasAccountNumber && !d.accountNumber ? 'Account number (saved; type to replace)' : 'Account number *'} value={d.accountNumber || ''} onChangeText={(v) => set('accountNumber', v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={18} />
            <Input label={d.hasIfsc && !d.ifsc ? 'IFSC (saved; type to replace)' : 'IFSC *'} value={(d.ifsc || '').toUpperCase()} onChangeText={(v) => set('ifsc', v.toUpperCase())} onEndEditing={lookupIfsc} autoCapitalize="characters" maxLength={11} />
            {ifscMsg && <Body style={{ color: ifscMsg.ok ? '#2a7' : colors.danger, marginBottom: 8, fontSize: 12 }}>{ifscMsg.msg}</Body>}
            {d.bankName ? <Body muted style={{ marginBottom: 8 }}>Bank: {d.bankName}</Body> : null}
            <ActionButton title={d.cancelledChequeUrl ? 'Replace cancelled cheque' : 'Upload cancelled cheque'} kind="ghost" onPress={pickCheque} loading={busy} />
            {d.cancelledChequeUrl ? <Body style={{ color: '#2a7', marginTop: 6 }}>Cheque uploaded</Body> : null}
          </Card>
        )}

        {step === 4 && (<>
          <Card style={{ marginBottom: 12 }}>
            {[
              ['Brand', d.brandName], ['Legal name', d.fullLegalName], ['Contact', `${d.contactName || ''} · ${d.contactEmail || ''}`],
              ['Catalogue', METHODS[d.catalogueSource]?.label], ['Warehouses', (d.warehouseCities || []).join(', ')],
              ['PAN', d.pan], ['GST', d.gst || '—'], ['Bank', `${d.accountName || (d.hasAccountName ? 'Holder saved' : '')} · ${d.ifsc || (d.hasIfsc ? 'IFSC saved' : '')}`],
            ].map(([k, v]) => <View key={k as string} style={{ marginBottom: 6 }}><Body muted style={{ fontSize: 12 }}>{k}</Body><Body>{(v as string) || '—'}</Body></View>)}
          </Card>
          <Card style={{ marginBottom: 12 }}>
            <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 6 }}>Terms</Body>
            <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled><Body muted style={{ fontSize: 12 }}>{terms || 'Loading…'}</Body></ScrollView>
            <View style={{ height: 8 }} />
            <Toggle label="I have read and accept the terms." value={agree} onChange={setAgree} />
          </Card>
        </>)}

        {error ? <Body style={{ color: colors.danger, marginVertical: 12 }}>{error}</Body> : null}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
          {step > 0 && <View style={{ flex: 1 }}><Button title="Back" kind="ghost" onPress={() => go(step - 1)} /></View>}
          <View style={{ flex: 1 }}>
            {step < 4 ? <Button title="Next" onPress={next} /> : <ActionButton title="Submit registration" onPress={submit} loading={busy} />}
          </View>
        </View>
        <View style={{ height: 12 }} />
        <Button title="Start over" kind="ghost" onPress={async () => { await AsyncStorage.removeItem(DRAFT_KEY); setD((p) => ({ ...fresh(), vendorId: p.vendorId, createdAt: p.createdAt })); go(0); }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
