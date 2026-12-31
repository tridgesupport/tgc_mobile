# Play Console pack

Copy these answers into Play Console. Files: `shop.md`, `store.md`.

## Before the first upload
1. **Firebase:** add Android apps `shop.thegiftcollective.app` and `shop.thegiftcollective.store`. Save each download as
   `apps/shop/google-services.json` and `apps/store/google-services.json`. In Expo, upload the FCM V1 service account
   key for both projects. Rebuild. Without this, notifications and incoming call ringing do not work.
2. **Server first:** run `drizzle/0024_chat_safety.sql` on the live database, then deploy the customer site and the
   vendor backend. Report, block, account deletion and `/delete-account` need them.
3. **Reviewer logins:** one customer and one vendor account on the live site, with email and password. Give the vendor
   one accepted bespoke chat with the customer, so the reviewer can see chat, report and block.
4. **Keys:** copy `~/.android-keys` and the `*_UPLOAD_*` lines of `~/.gradle/gradle.properties` to a password manager.

## Build
`powershell -ExecutionPolicy Bypass -File apps\shop\scripts\build-aab.ps1` (or `apps\store\...`). Output: `D:\01-TGC\release`.
Raise `expo.android.versionCode` before every upload.

## Account type
A new personal developer account needs a closed test with 12 testers for 14 days before public release.
An organisation account (needs a D-U-N-S number) does not.
