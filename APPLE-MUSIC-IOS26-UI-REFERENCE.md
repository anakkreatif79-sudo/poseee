# Pisee UI reference — Apple Music iOS 26 style

This design pass uses public screenshots and descriptions of Apple Music on iOS 26 as visual references. It is an original Pisee implementation and does not include Apple source code, assets, or SF Pro font files.

## Reference material checked

- Apple Music iOS 26 Home, Library and Now Playing screenshots: https://www.iphone-ticker.de/neu-in-ios-26-erweiterte-audiofunktionen-fuer-apple-music-und-podcasts-258072/
- Apple Music iOS 26 Home navigation and Liquid Glass behavior: https://appleinsider.com/articles/25/09/16/apple-music-ios-26-vs-ios-18-automix-liquid-glass-and-lyrics-in-your-language
- iOS 26 Apple Music feature overview: https://www.macrumors.com/guide/ios-26-music/
- Community Android reference (GPL-3.0): https://github.com/lastdaytheOG/Shiny
- Community Android reference (MIT): https://github.com/ChidcGithub/Revive
- Community Android reference (license must be read before reuse): https://github.com/greenprem/cadence

## Changes in Pisee v2.6 visual pass

- Reorganized bottom navigation into a floating translucent tab capsule plus an independent Search capsule.
- Kept the mini-player as its own floating glass surface above navigation.
- Changed tab labels to Home, Baru, Radio, Perpustakaan, and Cari.
- Reworked Home to a compact page title and Indonesia-first chart, followed by connected catalogue shelves.
- Reworked Perpustakaan into Apple Music-like destination rows: Playlist, Artis, Album, Lagu, and Diunduh.
- Reduced decorative hero panels and oversized gradients; tightened artwork geometry, spacing, typography, and translucency.
- Refined the Now Playing artwork, backdrop, controls, lyrics preview, and sheet presentation.

## Visual verification limitations

This CSS/JS implementation is not claimed to be pixel-identical to Apple Music. The current project remains a GeckoView-based overlay and still depends on the underlying YouTube Music DOM for catalogue and playback integration. Exact parity requires matching a specific iOS/device build, collecting screenshots for all relevant states, measuring differences, and testing on a real Android device. No screenshot capture comparison or Android APK build was run as part of this UI pass.
