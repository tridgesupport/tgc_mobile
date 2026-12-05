# tgc-mobile

Expo (Android + iOS) app "TGC Store" for vendors and admins. npm workspaces: `apps/store`, `packages/core` (API, auth, query, offline queue), `packages/ui`.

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

## Calls on Android
- Ringing: data-only push → `showRinging` (`packages/ui/src/call.tsx`) on channel `incoming_calls`, created in `MainApplication` by `plugins/withCallChannel.js` (system ringtone, ringer volume). notify-kit channels can't do this; to change the sound, use a new channel id.
- Needs a dev/EAS build (not Expo Go), `google-services.json` with both package names as `android.googleServicesFile`, and the FCM V1 key uploaded to Expo per app. The service-account key never goes in the repo.
- Lock screen: `modules/call-lock` (local Expo module, in each app's `expo.autolinking.nativeModulesDir`) shows only the call over the lock. `LockGuard` in both root layouts hides the rest, `CallScreen` releases the lock flags when the call ends, and `plugins/withCallLockScreen.js` sets them only for an active `incoming_calls` notification.
- Play Store release: file the full-screen-intent "calling app" declaration (Android 14+).

## Calls on iOS
- Incoming calls arrive as a visible time-sensitive push (`title: "Incoming call"`, `body: "<name> is calling · Tap to answer"`, default sound).
- Tapping the notification opens the call screen in its ringing state (with Accept and Decline buttons) and never auto-accepts. No CallKit or PushKit in v1.
- Apple-account test steps (run interactively by the user):
  a. `npx eas-cli device:create`
  b. `npx eas-cli build -p ios --profile preview` in each app (`apps/shop` and `apps/store`)
  c. install from the EAS link
  d. make a test call from Android to iPhone

## Known deviations
- Full approve (assets, levels, auto levels) is in the app (`approve/[id]`).
- Vendors can't set order status, only tracking fields (same as web).
