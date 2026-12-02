import type { DeliveryAddress } from './api';

/** The website's address rules (gift-collective `lib/delivery/address.ts`); the server checks again. */
export type AddressDraft = Partial<DeliveryAddress>;

const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

function normalisePhone(v: unknown): string {
  const d = (typeof v === 'string' ? v : '').replace(/[^\d]/g, '');
  const ten = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(ten) ? ten : '';
}

/** Returns the cleaned address, or the first error message. */
export function cleanAddress(raw: AddressDraft): DeliveryAddress | string {
  const a: DeliveryAddress = {
    recipientName: s(raw.recipientName, 120), phone: normalisePhone(raw.phone), altPhone: normalisePhone(raw.altPhone),
    flat: s(raw.flat, 60), wing: s(raw.wing, 40), building: s(raw.building, 160), landmark: s(raw.landmark, 160),
    road: s(raw.road, 160), area: s(raw.area, 120), pincode: s(raw.pincode, 6),
    kind: raw.kind === 'office' ? 'office' : 'home', accessNotes: s(raw.accessNotes, 300),
  };
  if (!a.recipientName) return 'Recipient name is required';
  if (!a.phone) return 'Enter a valid 10-digit mobile number';
  if (raw.altPhone?.trim() && !a.altPhone) return 'The alternate mobile number is not valid';
  if (!a.flat) return 'Flat or house number is required';
  if (!a.building) return 'Building or society name is required';
  if (!a.landmark) return 'A landmark is required so the rider can find you';
  if (!a.area) return 'Area is required';
  if (!/^\d{6}$/.test(a.pincode)) return 'Enter a 6-digit pincode';
  if (!a.altPhone) delete a.altPhone;
  if (!a.wing) delete a.wing;
  if (!a.road) delete a.road;
  if (!a.accessNotes) delete a.accessNotes;
  if (raw.lat != null && raw.lng != null) { a.lat = raw.lat; a.lng = raw.lng; }
  return a;
}

export function formatAddress(a: DeliveryAddress): string {
  const unit = [a.flat, a.wing ? `${a.wing} wing` : ''].filter(Boolean).join(', ');
  return [[unit, a.building].filter(Boolean).join(', '), a.road, `Near ${a.landmark.replace(/^near\s+/i, '')}`, `${a.area} - ${a.pincode}`].filter(Boolean).join('\n');
}
