# Pisee Android v2.7.2 — Android SDK package fix

## Root cause

The v2.7.1 workflow requested `platforms;android-37`, and the runner's configured SDK repository did not offer that package. The workflow therefore stopped before Gradle compilation. The `yes | sdkmanager --licenses` message (`yes: standard output: Broken pipe`) was a side effect of the license command closing its input after completing; it was not the missing-platform cause.

## Changes

- Set app `compileSdk` to API 36, a stable SDK package documented by Android's SDK Manager examples.
- Set workflow `ANDROID_API_LEVEL` to `36`.
- Let `android-actions/setup-android@v3` accept SDK licenses and install `platform-tools`, `platforms;android-36`, and `build-tools;36.0.0` in one step.
- Removed the duplicate manual `sdkmanager --licenses` and install invocation.
- Added explicit filesystem checks for the platform, build tools, and adb before Gradle runs.
- Preserved `minSdk = 26` (Android 8.0 Oreo) and `targetSdk = 35`.
- Incremented app version to `1.6.2` / versionCode `9` for tracking.
- Kept Kotlin 2.4.21, AGP 9.1.1, Gradle 9.3.1, Java 17, and the prior Kotlin build fix unchanged.

## Verification

- ZIP integrity checked.
- Workflow YAML parsed.
- Confirmed `compileSdk`, workflow API level, SDK packages, and app version are aligned.
- A full Android Gradle build was not run in this environment. Do not treat this ZIP as a verified APK build until GitHub Actions finishes `assembleDebug`.
