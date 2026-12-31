import { request } from './http';
import type {
  AdminSummary, BespokeCallView, BespokeItem, BrandPage, BrandPagePatch, BulkResult, BulkUpdates, IgKind, IgMedia, NewVideoProduct,
  PdfImport, PdfImportProduct, PdfProductPatch, PdfSendResult, Product, ProductPatch, QualityProduct, User, Vendor, VendorOrder, VendorSummary,
  VideoJob, VideoOptions,
} from './types';

export const PAGE = 25;
export interface FileRef { uri: string; name: string; type: string }
const qs = (o: Record<string, string | number | undefined>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&');

export const storeApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  me: () => request<User>('/api/auth/me'),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  deleteAccount: (reason: string) => request('/api/vendor/account', { method: 'DELETE', body: { reason } }),

  // vendor
  vendorSummary: (v: string) => request<VendorSummary>(`/api/vendors/${v}/summary`),
  vendorCompleteness: (v: string) =>
    request<{ complete: boolean; percent: number; next_step: number; missing: string[] }>(`/api/vendors/${v}/completeness`),
  registerPushToken: (v: string, token: string, platform = '', app_version = '') =>
    request(`/api/vendors/${v}/push-tokens`, { method: 'POST', body: { token, platform, app_version } }),
  deletePushToken: (v: string, token: string) =>
    request(`/api/vendors/${v}/push-tokens`, { method: 'DELETE', body: { token } }),
  vendor: (v: string) => request<Vendor>(`/api/vendors/${v}`),
  patchVendor: (v: string, body: Record<string, unknown>) => request(`/api/vendors/${v}`, { method: 'PATCH', body }),
  orders: (v: string, offset = 0) =>
    request<{ items: VendorOrder[] }>(`/api/vendors/${v}/orders?${qs({ limit: PAGE, offset })}`),
  patchOrder: (v: string, oid: string, body: { tracking_number?: string; tracking_url?: string; shipping_order_id?: string }) =>
    request(`/api/vendors/${v}/orders/${oid}`, { method: 'PATCH', body }),
  catalogue: (v: string, offset = 0, search = '', status: 'approved' | 'pending' | 'all' = 'approved') =>
    request<{ count: number; items: Product[] }>(`/api/vendors/${v}/catalogue?${qs({ status, limit: PAGE, offset, q: search })}`),
  bulkPatchProducts: (v: string, product_ids: string[], updates: BulkUpdates) =>
    request<BulkResult>(`/api/vendors/${v}/products/bulk`, { method: 'PATCH', body: { product_ids, updates }, timeoutMs: 60000 }),
  patchProduct: (v: string, pid: string, body: ProductPatch) =>
    request(`/api/vendors/${v}/products/${pid}`, { method: 'PATCH', body }),
  qualityIssues: (v: string) =>
    request<{ products: QualityProduct[]; count: number }>(`/api/vendors/${v}/quality-issues`),
  qualityResponse: (v: string, pid: string, body: { action: 'fixed_recheck' | 'keep_as_is'; note?: string }) =>
    request(`/api/vendors/${v}/products/${pid}/quality-response`, { method: 'POST', body }),
  bespoke: (v: string) =>
    request<{ new: BespokeItem[]; conversations: BespokeItem[]; unread_total: number }>(`/api/vendors/${v}/bespoke`),
  bespokeAccept: (v: string, rid: string) => request(`/api/vendors/${v}/bespoke/${encodeURIComponent(rid)}/accept`, { method: 'POST', body: {} }),
  bespokeDecline: (v: string, rid: string) => request(`/api/vendors/${v}/bespoke/${encodeURIComponent(rid)}/decline`, { method: 'POST', body: {} }),
  /** `peek` reads without marking the thread read. */
  bespokeMessages: (v: string, rid: string, peek = false) =>
    request<{ messages: any[]; open: boolean; blockedBy?: string | null; title: string; request_id: string; call: BespokeCallView | null }>(
      `/api/vendors/${v}/bespoke/${encodeURIComponent(rid)}/messages${peek ? '?peek=true' : ''}`),
  bespokeCall: (v: string, rid: string, action: 'start' | 'accept' | 'decline' | 'end', callId?: string) =>
    request<{ call: BespokeCallView | null; agora?: { appId: string; channel: string; uid: number; token: string } | null }>(
      `/api/vendors/${v}/bespoke/${encodeURIComponent(rid)}/call`, { method: 'POST', body: { action, callId } }),
  bespokeBlock: (v: string, rid: string, blocked: boolean) =>
    request(`/api/vendors/${v}/bespoke/${encodeURIComponent(rid)}/block`, { method: 'POST', body: { blocked } }),
  report: (v: string, body: { targetType: 'conversation' | 'message' | 'ai_result' | 'ai_hamper' | 'ai_text'; targetId: string; reason: string; note?: string; recipientId?: string }) =>
    request(`/api/vendors/${v}/report`, { method: 'POST', body }),
  bespokeSend: (v: string, rid: string, body: string, files: { uri: string; name: string; type: string }[] = []) => {
    const form = new FormData();
    form.append('body', body);
    for (const f of files) form.append('files', { uri: f.uri, name: f.name, type: f.type } as any);
    return request(`/api/vendors/${v}/bespoke/${encodeURIComponent(rid)}/messages`, { method: 'POST', form });
  },

  // ---- vendor: auth variants, registration, catalogue source, imports ----
  mode: () => request<{ read_only: boolean }>('/api/mobile/mode', { auth: false }),
  register: (email: string, password: string, vendor_id?: string) =>
    request<{ token?: string; user?: User }>('/api/auth/register', { method: 'POST', body: { email, password, vendor_id }, auth: false }),
  otpRequest: (email: string) => request('/api/auth/otp/request', { method: 'POST', body: { email }, auth: false }),
  otpVerify: (email: string, code: string) =>
    request<{ token: string; user: User }>('/api/auth/otp/verify', { method: 'POST', body: { email, code }, auth: false }),
  magicLink: (email: string) => request('/api/auth/magic-link', { method: 'POST', body: { email }, auth: false }),
  magicLogin: (token: string) =>
    request<{ token: string; user: User }>('/api/auth/magic-login', { method: 'POST', body: { token }, auth: false }),
  forgotPassword: (email: string) => request('/api/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
  resetPassword: (token: string, new_password: string) =>
    request('/api/auth/reset-password', { method: 'POST', body: { token, new_password }, auth: false }),
  changePassword: (current_password: string, new_password: string) =>
    request('/api/auth/change-password', { method: 'POST', body: { current_password, new_password } }),
  linkVendor: (body: Record<string, unknown>) => request('/api/auth/me/vendor', { method: 'PATCH', body }),
  saveVendor: (body: Record<string, unknown>) => request<any>('/api/vendors', { method: 'POST', body }),
  uploadCheque: (v: string, file: FileRef) => {
    const form = new FormData();
    form.append('file', file as any);
    return request(`/api/vendors/${v}/cheque`, { method: 'POST', form, timeoutMs: 60000 });
  },
  detectPlatform: (url: string) => request<any>('/api/detect-platform', { method: 'POST', body: { url } }),
  page: (slug: string) => request<{ title?: string; content: string }>(`/api/pages/${slug}`, { auth: false }),
  pages: () => request<Record<string, { title: string; content: string }>>('/api/pages', { auth: false }),
  catalogueSourceInfo: () => request<any>('/api/catalogue-source/info'),
  checkSheetLink: (sheet_url: string) => request<any>('/api/catalogue-source/check-link', { method: 'POST', body: { sheet_url } }),
  catalogueSource: (v: string) => request<any>(`/api/vendors/${v}/catalogue-source`),
  setCatalogueSource: (v: string, body: { source: string; sheet_url?: string; consent?: boolean }) =>
    request<any>(`/api/vendors/${v}/catalogue-source`, { method: 'POST', body }),
  fetchCatalogue: (v: string) => request<any>(`/api/vendors/${v}/fetch-catalogue`, { method: 'POST', body: {} }),
  importCsv: (v: string, csv: string) =>
    request<any>(`/api/vendors/${v}/import-csv`, { method: 'POST', raw: { body: csv, contentType: 'text/csv' }, timeoutMs: 60000 }),
  uploadPdf: (v: string, file: FileRef, force = false) => {
    const form = new FormData();
    form.append('file', file as any);
    return request<any>(`/api/vendors/${v}/pdf-imports${force ? '?force=true' : ''}`, { method: 'POST', form, timeoutMs: 120000 });
  },
  vendorPdfImports: (v: string) => request<{ items: PdfImport[] }>(`/api/vendors/${v}/pdf-imports`),
  vendorPdfImport: (v: string, id: number | string) =>
    request<PdfImport & { products: PdfImportProduct[] }>(`/api/vendors/${v}/pdf-imports/${id}`),
  retryPdfImport: (v: string, id: number | string) =>
    request(`/api/vendors/${v}/pdf-imports/${id}/retry`, { method: 'POST', body: {} }),
  patchPdfProduct: (v: string, id: number | string, key: string, body: PdfProductPatch) =>
    request<PdfImportProduct>(`/api/vendors/${v}/pdf-imports/${id}/products/${encodeURIComponent(key)}`, { method: 'PATCH', body }),
  uploadPdfImages: (v: string, id: number | string, files: FileRef[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f as any));
    return request<{ urls: string[] }>(`/api/vendors/${v}/pdf-imports/${id}/images`, { method: 'POST', form, timeoutMs: 60000 });
  },
  sendPdfProducts: (v: string, id: number | string, keys?: string[]) =>
    request<PdfSendResult>(`/api/vendors/${v}/pdf-imports/${id}/send`, { method: 'POST', body: { keys }, timeoutMs: 120000 }),

  // ---- vendor: brand page, Instagram, video to products ----
  brandPage: (v: string) => request<BrandPage>(`/api/vendors/${v}/brand-page`),
  patchBrandPage: (v: string, body: BrandPagePatch) => request(`/api/vendors/${v}/brand-page`, { method: 'PATCH', body }),
  instagramConnectUrl: (v: string) => request<{ auth_url: string }>(`/api/vendors/${v}/instagram/connect-url`),
  instagramSync: (v: string, body: { include_posts: boolean; include_reels: boolean; include_stories: boolean; limit: number }) =>
    request<{ synced_posts: number; synced_reels: number; synced_stories: number; source?: string }>(
      `/api/vendors/${v}/instagram/sync`, { method: 'POST', body, timeoutMs: 180000 }),
  instagramMedia: (v: string, kind: IgKind = 'all') =>
    request<{ items: IgMedia[] }>(`/api/vendors/${v}/instagram/media?${qs({ kind, limit: 100 })}`),
  instagramToProducts: (v: string, body: { media_ids: number[]; ai_extract: boolean }) =>
    request<{ created_count: number; errors?: { media_id: number; error: string }[]; ai_note?: string | null }>(
      `/api/vendors/${v}/instagram/to-products`, { method: 'POST', body, timeoutMs: 180000 }),
  videoJobs: (v: string) => request<{ items: VideoJob[] }>(`/api/vendors/${v}/video-to-images`),
  videoJob: (v: string, job: string) => request<VideoJob>(`/api/vendors/${v}/video-to-images/${job}`),
  startVideoUpload: (v: string, file: FileRef, o: VideoOptions) => {
    const form = new FormData();
    form.append('file', file as any);
    if (o.start_sec !== undefined) form.append('start_sec', String(o.start_sec));
    if (o.end_sec !== undefined) form.append('end_sec', String(o.end_sec));
    return request<{ job_id: string }>(`/api/vendors/${v}/video-to-images`, { method: 'POST', form, timeoutMs: 600000 });
  },
  startVideoFromLink: (v: string, video_url: string, o: VideoOptions) =>
    request<{ job_id: string }>(`/api/vendors/${v}/video-to-images`, { method: 'POST', body: { video_url, ...o }, timeoutMs: 180000 }),
  startVideoFromInstagram: (v: string, instagram_media_id: number, o: VideoOptions) =>
    request<{ job_id: string }>(`/api/vendors/${v}/video-to-images`, { method: 'POST', body: { instagram_media_id, ...o }, timeoutMs: 180000 }),
  videoCreateProducts: (v: string, job: string, products: NewVideoProduct[]) =>
    request<{ created_count: number }>(`/api/vendors/${v}/video-to-images/${job}/create-products`,
      { method: 'POST', body: { products }, timeoutMs: 180000 }),
  bespokeUpload: (v: string, rid: string, files: FileRef[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f as any));
    return request<{ urls: string[] }>(`/api/vendors/${v}/bespoke/${rid}/upload`, { method: 'POST', form, timeoutMs: 60000 });
  },
  bespokeCreateProduct: (v: string, rid: string, body: Record<string, unknown>) =>
    request<any>(`/api/vendors/${v}/bespoke/${rid}/product`, { method: 'POST', body }),
  job: (id: string) => request<any>(`/api/scrape-status/${id}`),

  // admin
  adminSummary: () => request<AdminSummary>('/api/admin/summary'),
  pending: (offset = 0) =>
    request<{ products: Product[]; count: number }>(`/api/admin/products/pending?${qs({ limit: PAGE, offset })}`),
  approveAnyway: (pid: string, reason: string) =>
    request(`/api/admin/products/${pid}/approve-anyway`, { method: 'POST', body: { reason } }),
  rejectProduct: (pid: string) => request(`/api/admin/products/${pid}`, { method: 'DELETE' }),
  vendors: (offset = 0) => request<{ vendors: Vendor[]; count: number }>(`/api/vendors?${qs({ limit: PAGE, offset })}`),
  vendorDetails: (v: string) => request<any>(`/api/admin/vendors/${v}/details`),
  adminBespoke: () => request<{ requests: any[] }>('/api/admin/bespoke'),
  adminBespokeResend: (rid: string) => request(`/api/admin/bespoke/${rid}/resend`, { method: 'POST', body: {} }),

  // ---- admin: approvals, quality, taxonomy ----
  approvePending: (pid: string, body: Record<string, unknown>) =>
    request(`/api/admin/products/${pid}/approve`, { method: 'POST', body }),
  clearFlags: (pid: string) => request(`/api/admin/products/${pid}/clear-flags`, { method: 'POST', body: {} }),
  pendingFiltered: (offset = 0, o: { vendor_id?: string } = {}) =>
    request<{ products: Product[]; count: number }>(`/api/admin/products/pending?${qs({ limit: PAGE, offset, ...o })}`),
  pendingAll: () =>
    request<{ products: any[]; count: number }>(`/api/admin/products/pending?limit=2000`),
  aiScores: () => request<any>('/api/admin/ai/scores'),
  qualityList: (o: { status?: string; listing?: string; vendor_id?: string; code?: string } = {}) =>
    request<any>(`/api/admin/quality?${qs({ ...o, limit: 1000 })}`),
  qualityBlockers: () => request<any>('/api/admin/quality/blockers'),
  qualityNotes: () => request<any>('/api/admin/quality/notes'),
  qualitySendAll: () => request<any>('/api/admin/quality/send-all', { method: 'POST', body: {}, timeoutMs: 60000 }),
  productQuality: (pid: string) => request<any>(`/api/admin/products/${pid}/quality`),
  productRecheck: (pid: string) => request<any>(`/api/admin/products/${pid}/quality/recheck`, { method: 'POST', body: {} }),
  taxonomyTree: () => request<any>('/api/taxonomy/tree'),
  taxonomyNames: () => request<any>('/api/admin/taxonomy/tree'),
  productTaxonomy: (pid: string) => request<any>(`/api/admin/products/${pid}/taxonomy`),
  productTaxonomyAuto: (pid: string) => request<any>(`/api/admin/products/${pid}/taxonomy/auto`, { method: 'POST', body: {} }),
  taxonomyPreview: (body: { title: string; description?: string; product_type?: string; tags?: string[] }) =>
    request<any>('/api/admin/taxonomy/preview', { method: 'POST', body }),
  reclassify: (o: { vendor_id?: string; dry_run?: boolean; include_manual?: boolean }) =>
    request<any>(`/api/admin/taxonomy/reclassify?${qs({
      vendor_id: o.vendor_id, dry_run: o.dry_run ? 'true' : 'false', include_manual: o.include_manual ? 'true' : 'false' })}`,
    { method: 'POST', body: {}, timeoutMs: 120000 }),
  taxonomyApply: (ids: string[]) => request<any>('/api/admin/taxonomy/apply', { method: 'POST', body: { ids }, timeoutMs: 120000 }),
  taxonomyUnclassified: () => request<any>('/api/admin/taxonomy/unclassified'),

  // ---- admin: vendors ----
  patchVendorAdmin: (v: string, body: Record<string, unknown>) => request<any>(`/api/vendors/${v}`, { method: 'PATCH', body }),
  pullProducts: (v: string) => request<{ job_id: string }>(`/api/vendors/${v}/pull-products`, { method: 'POST', body: {} }),
  scrapeDrive: (url: string, brand: string, vendor_id?: string) =>
    request<any>('/api/scrape-drive', { method: 'POST', body: { url, brand, vendor_id }, timeoutMs: 120000 }),
  pushToStorage: (body: { products: any[]; brand: string; vendor_id?: string }) =>
    request<{ job_id: string }>('/api/push-to-storage', { method: 'POST', body }),

  // ---- admin: catalogue ----
  rawCatalogue: (offset = 0, o: { vendor_id?: string; q?: string } = {}) =>
    request<any>(`/api/admin/catalogue/raw?${qs({ limit: PAGE, offset, ...o })}`),
  toPending: (id: string) => request<any>(`/api/admin/catalogue/${id}/to-pending`, { method: 'POST', body: {} }),
  approvedCatalogue: (offset = 0, o: { level_1?: string; brand?: string; homepage?: boolean; removed?: boolean } = {}) =>
    request<{ count: number; products: any[] }>(`/api/catalogue?${qs({
      admin: 'true', limit: 50, offset, level_1: o.level_1, brand: o.brand,
      homepage: o.homepage ? 'true' : undefined, include_vendor_removed: o.removed ? 'true' : undefined })}`)
      // The list uses CSV column names; the PATCH body (and the screens) use DB names.
      .then((r) => ({ ...r, products: (r.products ?? []).map((p) => ({
        ...p, title: p.product_name, description: p.product_description, vendor_brand_name: p.brand })) })),
  patchCatalogue: (id: string, body: Record<string, unknown>) =>
    request<any>(`/api/catalogue/${id}`, { method: 'PATCH', body }),
  pdfImports: (status?: string) => request<{ items: any[] }>(`/api/admin/pdf-imports?${qs({ status })}`),
  pdfBacklog: () => request<{ items: any[] }>('/api/admin/pdf-imports/backlog'),
  pdfImport: (id: number | string) => request<any>(`/api/admin/pdf-imports/${id}`),
  pdfDecision: (id: number | string, body: { decision: string; pages?: number[]; code?: string }) =>
    request<any>(`/api/admin/pdf-imports/${id}/decision`, { method: 'POST', body }),
  pdfSavePage: (id: number | string, page: number, products: any[]) =>
    request<any>(`/api/admin/pdf-imports/${id}/pages/${page}/products`, { method: 'PUT', body: { products } }),
  pdfProcessNow: (id: number | string) =>
    request<{ ok: boolean; worker_running: boolean }>(`/api/admin/pdf-imports/${id}/process-now`, { method: 'POST', body: {} }),
  pdfRerun: (id: number | string) => request<any>(`/api/admin/pdf-imports/${id}/rerun`, { method: 'POST', body: {} }),

  // ---- admin: more ----
  apiKeys: () => request<{ items: any[] }>('/api/admin/api-keys'),
  createApiKey: (label: string, can_read_credentials = false) =>
    request<{ api_key: string; id: string; label: string }>('/api/admin/api-keys', { method: 'POST', body: { label, can_read_credentials } }),
  revokeApiKey: (id: string) => request(`/api/admin/api-keys/${id}`, { method: 'DELETE' }),
  savePage: (slug: string, content: string) => request(`/api/pages/${slug}`, { method: 'PUT', body: { content } }),
  uploadPage: (slug: string, file: FileRef) => {
    const form = new FormData();
    form.append('file', file as any);
    return request<any>(`/api/pages/${slug}/upload`, { method: 'POST', form, timeoutMs: 60000 });
  },
  hampers: () => request<{ hampers: any[] }>('/api/admin/hampers'),
  hamperVisibility: (id: string | number, status: string) =>
    request(`/api/admin/hampers/${id}/visibility`, { method: 'POST', body: { status } }),
  hamperImages: (o: Record<string, string | number | undefined> = {}) => request<any>(`/api/admin/hamper-images?${qs(o)}`),
  hamperImageStats: () => request<any>('/api/admin/hamper-images/stats'),
  hamperImage: (id: string | number) => request<any>(`/api/admin/hamper-images/${id}`),
  hamperImageReview: (id: string | number, flag: string, note: string) =>
    request(`/api/admin/hamper-images/${id}/review`, { method: 'POST', body: { flag, note } }),

  // ---- admin: AI tools ----
  aiOverview: (days = 7) => request<any>(`/api/admin/ai/overview?${qs({ days })}`),
  aiPriority: () => request<{ vendor_id: string | null }>('/api/admin/ai/priority'),
  setAiPriority: (vendor_id: string | null) => request('/api/admin/ai/priority', { method: 'POST', body: { vendor_id } }),
  aiRuns: (o: Record<string, string | number | undefined> = {}) => request<any>(`/api/admin/ai/runs?${qs({ limit: 50, ...o })}`),
  aiRun: (id: string | number) => request<any>(`/api/admin/ai/runs/${id}`),
  aiProducts: (o: Record<string, string | number | undefined> = {}) => request<any>(`/api/admin/ai/products?${qs(o)}`),
  productAi: (pid: string) => request<any>(`/api/admin/products/${pid}/ai`),
  productAiRedo: (pid: string) => request<any>(`/api/admin/products/${pid}/ai/redo`, { method: 'POST', body: {} }),
  rejectDescription: (id: string | number) => request(`/api/admin/ai/descriptions/${id}/reject`, { method: 'POST', body: {} }),
  lessons: () => request<{ lessons: any[] }>('/api/admin/ai/lessons'),
  learnLessons: () => request<{ added: number }>('/api/admin/ai/lessons/learn', { method: 'POST', body: {}, timeoutMs: 90000 }),
  lessonDecision: (id: string | number, status: 'active' | 'rejected' | 'candidate') =>
    request(`/api/admin/ai/lessons/${id}/decision`, { method: 'POST', body: { status } }),
};
