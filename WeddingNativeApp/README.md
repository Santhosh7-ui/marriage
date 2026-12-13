# Santhosh & Ambika — Native SwiftUI App (macOS & iOS)

A pure native SwiftUI app built for **Mac (macOS 14+)** and **iPhone (iOS 17+)** from a single codebase. It connects directly to your existing wedding website API (`/api/login`, `/api/photos`, `/api/image`) with two-tier memory + persistent disk caching and hardware thumbnail downsampling for instant scrolling.

## Features
- **Universal Native UI:** Sidebar `NavigationSplitView` on Mac; native `TabView` on iPhone.
- **Instant Offline Caching:** Images are cached in RAM (`NSCache`) and persistently on disk (`WeddingPhotoCache`), with hardware-downsampled thumbnails (`CGImageSourceCreateThumbnailAtIndex`).
- **Full-Screen Lightbox:** Pinch/double-tap zoom, swipe & arrow-key navigation, adjacent photo prefetching, Favorite button, and native Share/Save.
- **Wedding & Reception Albums:** Interactive paged spread reader + continuous scroll mode with page scrubber.

## Run Immediately on Mac (No Xcode Required)
```bash
cd WeddingNativeApp
swift run
```
Enter your deployed Cloudflare Pages URL (or `http://localhost:3000` when running `gallery` locally) and guest password.

## Build & Install on iPhone + Mac with Xcode
1. Install **Xcode** from the Mac App Store (if not already installed).
2. Either:
   - **Option A (XcodeGen):** `brew install xcodegen && xcodegen generate`, then open `WeddingNativeApp.xcodeproj`.
   - **Option B (Direct in Xcode):** Open `WeddingNativeApp/Package.swift` directly in Xcode, or create a new Multiplatform App in Xcode and drag `Sources/WeddingNativeApp` into it.
3. Select your Apple ID under **Signing & Capabilities**, connect your iPhone (or choose **My Mac**), and press **Run (⌘R)**.
