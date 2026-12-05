# TGC Shop: Play Store release (Android)

Package `shop.thegiftcollective.app`. Built and signed locally on Windows. Uses **Play App Signing**: Google holds the app-signing key, and we sign uploads with our **upload key**. If the upload key is lost, Play support can reset it.

## Upload key (outside the repo, never commit it)
| File | Purpose |
|---|---|
| `C:\Users\ASUS\.android-keys\tgc-shop\tgc-shop-upload.jks` | Upload keystore (PKCS12, RSA 4096, alias `tgc-shop-upload`, valid until 2054) |
| `C:\Users\ASUS\.android-keys\tgc-shop\upload_certificate.pem` | Public upload certificate (only if Play asks for it) |
| `C:\Users\ASUS\.android-keys\tgc-shop\fingerprints.txt` | SHA-1 and SHA-256, to add in Firebase |
| `C:\Users\ASUS\.gradle\gradle.properties` | `TGC_SHOP_UPLOAD_STORE_FILE`, `_STORE_PASSWORD`, `_KEY_ALIAS`, `_KEY_PASSWORD` |

Back up the `.jks` file and its password (from `gradle.properties`) to a password manager or vault that isn't this PC.

`plugins/withReleaseSigning.js` makes the release build use these properties. A release build fails if they're missing, so it never ships a debug-signed bundle.

## Build
```powershell
powershell -ExecutionPolicy Bypass -File apps\shop\scripts\build-aab.ps1
```
The script:
- uses Android Studio's JBR as `JAVA_HOME`
- sets the production API (`https://thegiftcollective.shop`, live)
- runs `expo prebuild --clean`
- points Gradle at SDK **CMake 3.31.6**, whose ninja 1.12 handles native paths over 260 characters (the default 3.22.1 fails; install once with `sdkmanager "cmake;3.31.6"`, and keep `LongPathsEnabled=1`)
- runs `gradlew bundleRelease`

Don't map the repo to a short drive letter with `subst`: Node resolves the workspace links back to `D:` and the build breaks.

Output: `D:\01-TGC\release\tgc-shop-<version>-<versionCode>.aab`.

**Every upload needs a higher `expo.android.versionCode`** in `app.json`. Bump `expo.version` for user-visible releases.

Verify the signature: `jarsigner -verify -certs <aab>` should show `CN=The Gift Collective`, not `Android Debug`.

## Firebase (push and call ringing)
- Add a `google-services.json` that includes `shop.thegiftcollective.app`, and set `android.googleServicesFile` in `app.json`.
- In Firebase, add the SHA-1 and SHA-256 from `fingerprints.txt`. After the first upload, also add the **app signing key** SHA from Play Console → Test and release → App integrity.

## Play Console checklist
1. Create the app (default language, app, free). Play App Signing is on by default; keep it.
2. Upload the `.aab` to **Internal testing** first, add testers and roll out.
3. Store listing:
   - 512×512 icon
   - 1024×500 feature graphic
   - at least 2 phone screenshots
   - short description (≤80 characters) and full description (≤4000 characters)
4. App content:
   - privacy policy URL
   - **Data safety**: name, email and phone for the account, in-app audio for calls (not recorded), push tokens, purchase history
   - content rating questionnaire
   - target audience 18+
   - ads: no
   - **App access**: give a reviewer test login
5. Permission declarations:
   - **`USE_FULL_SCREEN_INTENT`**: declare the app as a calling app (Android 14+ full-screen incoming calls).
   - `RECORD_AUDIO` is used for in-app calls with makers.
6. A new **personal** developer account must run a closed test with 12+ testers for 14 days before it can go to production. Organisation accounts skip this.
