# TGC Store: Play Store release (Android)

Package `shop.thegiftcollective.store`. Same steps as `apps/shop/RELEASE-ANDROID.md`, with these differences:

- Upload key: `C:\Users\ASUS\.android-keys\tgc-store\tgc-store-upload.jks` (alias `tgc-store-upload`), created 31 December 2026.
- Gradle properties: `TGC_STORE_UPLOAD_STORE_FILE`, `_STORE_PASSWORD`, `_KEY_ALIAS`, `_KEY_PASSWORD`.
- Build: `powershell -ExecutionPolicy Bypass -File apps\store\scripts\build-aab.ps1`
- Output: `D:\01-TGC\release\tgc-store-<version>-<versionCode>.aab`
- Listing and forms: `docs/play/store.md`

Back up the key and its password somewhere other than this PC.
