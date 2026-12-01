import type { Order, OrderStatus } from '../api';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending', confirmed: 'Confirmed', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', address_provided: 'Address received',
};
/** The website's order reference. */
export const orderRef = (id: string) => id.slice(0, 8).toUpperCase();
export const orderTone = (s: OrderStatus): 'ok' | 'warn' | 'neutral' => (s === 'delivered' ? 'ok' : s === 'pending' ? 'warn' : 'neutral');
export function orderTitle(o: Order) {
  if (o.items?.length) return o.items.length > 1 ? `${o.items[0].name} + ${o.items.length - 1} more` : o.items[0].name;
  return o.productName || 'Order';
}
export const orderDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
