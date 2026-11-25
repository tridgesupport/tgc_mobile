# tgc-mobile

Expo (Android only) app "TGC Store" for vendors and admins. npm workspaces: `apps/store`, `packages/core` (API, auth, query, offline queue), `packages/ui`.

## Hard rules
- **DB:** since 2026-11-25 the app may run against PROD (cold-grass) READ-ONLY only: backend started with DB_READ_ONLY=1, SCHEDULER_IN_WEB=0, AI_WORKER_IN_WEB=0 and no Brevo/ImageKit/Razorpay/Google/Anthropic keys. Writes stay blocked until the user lifts it; test writes on `DEV_DATABASE_URL` (ep-long-darkness) first. Never SQLite.
- Backend work lives in the `tgc-store-api` worktree (branch `feat/mobile-store-api`). Don't touch the original vendor checkout (it has uncommitted user changes). No commits/pushes unless asked.
- Expo APIs change every SDK: read `apps/store/AGENTS.md` and the current docs before using an Expo API.

## Performance rules
- Lists: FlashList, paged (`PAGE`=25), `onEndReached` for next page; never render full catalogues in a ScrollView.
- Images: `expo-image` via `ProductImage` (disk cache); pass optimized ImageKit URLs.
- Server state in TanStack Query with sensible `staleTime`; persisted via AsyncStorage (not MMKV, so Expo Go works).
- GETs retry with backoff; writes never auto-retry (offline queue handles replays).
- Keep screens thin; shared UI in `packages/ui`, API in `packages/core/storeApi.ts`.

## Checks
`cd apps/store && npx tsc --noEmit && npx expo-doctor`

## Known deviations
- Full approve (assets, levels, auto levels) is in the app (`approve/[id]`).
- Vendors can't set order status, only tracking fields (same as web).
