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
export interface BulkUpdates {
  vendor_price?: number; min_order_qty?: number; delivery_days?: number; returnable?: boolean; inventory_quantity?: number;
}
export interface BulkResult { updated_count: number; failed: { id: string; error: string }[] }

export type PdfStatus = 'queued' | 'processing' | 'needs_review' | 'done' | 'failed';
export interface PdfImport {
  id: number; filename: string; status: PdfStatus; status_text?: string | null; created_at?: string | null;
  processed_at?: string | null; products_sent?: number | null; page_count?: number | null; pages_passed?: number | null;
  /** Products read from the file that haven't been sent yet. */
  products_ready?: number | null;
}
export interface PdfImportProduct {
  title?: string | null; description?: string | null; price?: number | string | null; images?: string[] | null;
  variants?: { option1_value?: string | null; price?: number | string | null; sku?: string | null }[] | null;
  page?: number | null; status?: 'draft' | 'sent' | 'removed' | null;
  key: string; compare_at_price?: number | string | null; option1_name?: string | null;
  min_order_qty?: number | null; stock?: number | null; delivery_days?: number | null;
  returnable?: boolean | null; sku?: string | null; product_type?: string | null; tags?: string[] | null;
  /** Sent, but an approved product with the same key was left unchanged. */
  held?: boolean | null; flags: { text: string; blocking: boolean }[];
}
/** The vendor's edit to an unsent PDF product. Omitted fields are left as they are. */
export interface PdfProductPatch {
  title?: string; description?: string; price?: number | null; compare_at_price?: number | null;
  min_order_qty?: number | null; stock?: number | null; delivery_days?: number | null;
  returnable?: boolean | null; sku?: string | null; product_type?: string | null; tags?: string[];
  variants?: { option1_value: string; price: number | null }[]; images?: string[]; removed?: boolean;
}
export interface PdfSendResult { sent: number; held: number; needs_price: (string | null)[]; errors: string[] }

export interface BrandPage {
  brand_name: string | null; brand_slug: string | null; brand_bio: string | null; logo_url: string | null;
  brand_banner_url: string | null; instagram_handle: string | null; instagram_connected: boolean;
  instagram_oauth_available: boolean; show_instagram_feed: boolean; instagram_last_synced_at: string | null;
}
export type BrandPagePatch = Partial<Pick<BrandPage,
  'brand_slug' | 'brand_bio' | 'logo_url' | 'brand_banner_url' | 'instagram_handle' | 'show_instagram_feed'>>;

export type IgKind = 'all' | 'post' | 'reel' | 'story';
export interface IgMedia {
  id: number; ig_media_id: string; media_kind: string; media_type?: string | null; caption?: string | null;
  permalink?: string | null; thumbnail_url?: string | null; video_url?: string | null; posted_at?: string | null;
  expires_at?: string | null; imported_product_id?: string | null;
}

export type VideoMode = 'interval' | 'scene';
export type VideoStatus = 'queued' | 'processing' | 'ready' | 'failed';
export interface VideoFrame { frame_id: string; timestamp_sec: number; image_url: string; sharpness_score?: number | null }
export interface VideoSuggestion {
  group_id: string; title?: string | null; description?: string | null; price_guess?: number | string | null; frame_ids: string[];
}
export interface VideoJob {
  job_id: string; status: VideoStatus; source_type?: string | null; mode?: VideoMode | null; created_at?: string | null;
  duration_sec?: number | null; frames?: VideoFrame[] | null; ai_suggestions?: VideoSuggestion[] | null; error?: string | null;
}
/** The part of the video to read, in seconds. The server picks the pictures; with no `end_sec` it reads up to 2 minutes. */
export interface VideoOptions { start_sec?: number; end_sec?: number }
/** A crop as fractions (0 to 1) of the picture. */
export interface CropRect { x: number; y: number; w: number; h: number }
export interface NewVideoProduct {
  title: string; description?: string; price?: number; min_order_qty?: number; frame_ids: string[];
  /** frame_id to crop; frames without one are used whole. */
  crops?: Record<string, CropRect>;
}

export interface BespokeCallView {
  id: string; status: 'ringing' | 'active' | 'ended' | 'missed' | 'declined'; caller: 'customer' | 'maker';
  createdAt: string; answeredAt: string | null;
}

export interface BespokeItem {
  recipient_id: string; request_id: string; title: string; brief?: string; occasion?: string | null;
  recipient_status?: string; request_status?: string; unread?: number; needed_by?: string | null;
  budget_min_paise?: number | null; budget_max_paise?: number | null;
}
