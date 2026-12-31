# Builds a signed Play Store bundle (.aab) for TGC Store on Windows.
# Usage (from anywhere):  powershell -ExecutionPolicy Bypass -File apps\store\scripts\build-aab.ps1
# Needs: Android Studio (its JBR), Android SDK with "CMake 3.31.6", and the upload key properties
# in ~/.gradle/gradle.properties (see apps/store/RELEASE-ANDROID.md).
$ErrorActionPreference = 'Stop'

$app_dir  = (Resolve-Path "$PSScriptRoot\..").Path               # tgc-mobile\apps\store
$out   = Join-Path (Resolve-Path "$app_dir\..\..\..").Path 'release'   # D:\01-TGC\release
$sdk   = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$cmake = Join-Path $sdk 'cmake\3.31.6'

# Java 17+ from Android Studio, not the JDK 23 on PATH.
$env:JAVA_HOME = (Get-Item 'C:\Program Files\Android\Android Studio*\jbr' -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
if (-not $env:JAVA_HOME) { throw 'Android Studio (its jbr folder) was not found' }
$env:Path = "$env:JAVA_HOME\bin;$env:Path"

# Production API, same values as the "production" profile in eas.json.
$env:EXPO_PUBLIC_STORE_API_URL = 'https://thegiftcollective.store'
$env:EXPO_PUBLIC_PORTAL_URL    = 'https://thegiftcollective.store'
$env:NODE_ENV = 'production'

$props = Join-Path $env:USERPROFILE '.gradle\gradle.properties'
if (-not (Test-Path $props) -or -not (Select-String -Path $props -Pattern '^TGC_STORE_UPLOAD_STORE_FILE=' -Quiet)) {
  throw "Upload key properties missing in $props (see apps/store/RELEASE-ANDROID.md)"
}
# The SDK's default CMake 3.22.1 ships ninja 1.10, which fails on native object paths over 260
# characters. CMake 3.31.6 ships ninja 1.12, which handles long paths (LongPathsEnabled=1 is required).
if (-not (Test-Path "$cmake\bin\ninja.exe")) {
  throw "Install SDK CMake 3.31.6: sdkmanager ""cmake;3.31.6"""
}

try {
  Set-Location $app_dir
  npx expo prebuild -p android --clean --no-install
  if ($LASTEXITCODE -ne 0) { throw 'expo prebuild failed' }

  # prebuild regenerates android/, so point Gradle at the newer CMake each time.
  "sdk.dir=$($sdk -replace '\\','/')`ncmake.dir=$($cmake -replace '\\','/')" |
    Set-Content -Encoding ascii "$app_dir\android\local.properties"

  Set-Location "$app_dir\android"
  .\gradlew.bat bundleRelease --no-daemon
  if ($LASTEXITCODE -ne 0) { throw 'gradle bundleRelease failed' }

  $app = (Get-Content "$app_dir\app.json" -Raw | ConvertFrom-Json).expo
  New-Item -ItemType Directory -Force $out | Out-Null
  $dest = Join-Path $out ("tgc-store-{0}-{1}.aab" -f $app.version, $app.android.versionCode)
  Copy-Item "$app_dir\android\app\build\outputs\bundle\release\app-release.aab" $dest -Force
  Write-Host "Built $dest"
}
finally {
  Set-Location $PSScriptRoot
}
