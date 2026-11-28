export type Role = 'admin' | 'vendor';
export interface User { id: string; email: string; role: Role; vendor_id: string | null }

export interface VendorSummary {
  vendor_id: string; orders_to_ship: number; orders_total: number; products_live: number;
  low_stock: number; quality_issues: number; bespoke_new: number; bespoke_unread: number;
}
export interface AdminSummary { pending_products: number; vendors: number; bespoke_requests: number }

export interface VendorOrder {
  id: string; customer_order_id: string; vendor_id: string; product_title: string | null; variant_title: string | null;
  quantity: number; unit_price: number | null; total_price: number | null; paid_status: string | null;
  fulfillment_status: string | null; tracking_number: string | null; tracking_url: string | null;
  customer_name: string | null; customer_phone: string | null; shipping_address: Record<string, string> | null;
  order_date: string | null;
}
export interface Product {
  id: string; title: string | null; description?: string | null; vendor_price?: number | string | null;
  price?: string | null; inventory_quantity?: number | null; delivery_days?: number | null;
  min_order_qty?: number | null; returnable?: boolean | null; show_product?: boolean;
  status?: string; imagekit_url?: string | null; imagekit_optimized_url?: string | null; vendor_id?: string | null;
  vendor_brand_name?: string | null; sku?: string | null;
}
export interface ProductPatch {
  vendor_price?: number; inventory_quantity?: number; delivery_days?: number;
  min_order_qty?: number; returnable?: boolean; clear_returnable_override?: boolean;
  show_product?: boolean; title?: string; description?: string;
  vendor_hide_reason?: string; vendor_deleted?: boolean; vendor_delete_reason?: string;
}
export interface QualityProduct {
  id: string; title: string; image: string | null; rechecking: boolean;
  reasons: { label: string; detail: string; fix: string }[];
  your_last_response: { action: string; note: string; at: string } | null;
}
export interface Vendor {
  id: string; brand_name: string | null; contact_name?: string | null; contact_email?: string | null;
  contact_phone?: string | null; status?: string | null; notify_email?: string | null;
  accepts_custom_orders?: boolean | null; accepts_customer_queries?: boolean | null;
  processing_days?: string | null; accepts_returns?: boolean | null; return_days?: string | null;
  bank_name?: string | null; account_number_last4?: string | null; has_account_number?: boolean;
  ifsc_masked?: string | null; has_ifsc?: boolean; account_name_masked?: string | null;
  has_account_name?: boolean; banking_encrypted?: boolean;
}
export interface BespokeItem {
  recipient_id: string; request_id: string; title: string; brief?: string; occasion?: string | null;
  recipient_status?: string; request_status?: string; unread?: number; needed_by?: string | null;
  budget_min_paise?: number | null; budget_max_paise?: number | null;
}
