# Pisee Android build fix v2.7.1

## Root cause found in the supplied GitHub Actions log

The build used Android Gradle Plugin 9.1.1's built-in Kotlin compiler line (Kotlin 2.2.x), while the resolved Google Play Services Cast Framework dependency brought Kotlin standard-library metadata 2.4.0 (`kotlin-stdlib:2.4.21`). The compiler reported that it expected metadata 2.2.0 and could only read through 2.3.0. The many unresolved Kotlin standard-library symbols (`listOf`, `startsWith`, `apply`, `use`, `firstOrNull`, etc.) are cascading symptoms of this compiler/metadata mismatch.

## Changes made

1. Pinned `org.jetbrains.kotlin.android` Gradle plugin to `2.4.21` in the root Gradle plugin declarations and applied it to the app module.
2. Set `android.builtInKotlin=false` so AGP 9 does not silently use its older built-in KGP for this module.
3. Set `android.newDsl=false` because the external Kotlin Android plugin is not compatible with AGP 9's new Android DSL while using the opt-out path.
4. Set Kotlin JVM target to 17 to match Java `sourceCompatibility` and `targetCompatibility`.
5. Switched `compileSdk` to the legacy DSL form `compileSdk = 37` for the `android.newDsl=false` compatibility path.
6. Changed the GitHub Actions Android platform package from `android-37.0` to `android-37`.
7. Replaced three mutable-list `+=` operations in `CarMediaLibraryService.kt` with explicit `.add(...)` calls, avoiding the misleading `val cannot be reassigned` follow-on diagnostics seen while the Kotlin standard library was unresolved.
8. Incremented app version to `1.6.1` / versionCode `8` for the corrected source.

## Compatibility basis

Kotlin's published compatibility table lists Kotlin Gradle Plugin 2.4.20–2.4.21 as fully compatible with Gradle 7.6.3–9.7.0 and Android Gradle Plugin 8.5.2–9.3.1. The project's Gradle 9.3.1 and AGP 9.1.1 versions are within those ranges.

Android's AGP 9 migration guide documents that AGP 9 enables built-in Kotlin by default, that `android.builtInKotlin=false` opts out, and that `android.newDsl=false` is also needed when using the external `kotlin-android` plugin during this compatibility path.

## Verification status

- ZIP archive integrity: checked after packaging.
- XML resources and manifest: syntax checked.
- Build configuration and Kotlin version declarations: statically checked.
- Full Gradle/Android build: NOT run in this environment. This runner has no Gradle executable or Android SDK and cannot resolve external hosts, so a successful APK build is not claimed. Run the included GitHub Actions workflow and inspect the next log for any new, non-cascading compiler errors.
