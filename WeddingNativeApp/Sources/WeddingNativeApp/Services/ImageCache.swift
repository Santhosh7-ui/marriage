import CryptoKit
import ImageIO
import SwiftUI

#if os(macOS)
import AppKit
typealias PlatformImage = NSImage
#else
import UIKit
typealias PlatformImage = UIImage
#endif

actor WeddingImageCache {
    static let shared = WeddingImageCache()

    private let memoryCache = NSCache<NSString, PlatformImage>()
    private let diskDirectory: URL
    private var inFlight: [String: Task<PlatformImage?, Never>] = [:]

    private init() {
        memoryCache.countLimit = 250
        memoryCache.totalCostLimit = 200 * 1024 * 1024 // 200 MB RAM budget

        let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        diskDirectory = caches.appendingPathComponent("WeddingPhotoCache", isDirectory: true)
        try? FileManager.default.createDirectory(at: diskDirectory, withIntermediateDirectories: true)
    }

    private func cacheKey(for url: URL, maxPixelSize: Int?) -> String {
        let raw = "\(url.absoluteString)|\(maxPixelSize ?? 0)"
        let digest = SHA256.hash(data: Data(raw.utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
    }

    private func diskFileURL(for url: URL) -> URL {
        let digest = SHA256.hash(data: Data(url.absoluteString.utf8))
        let name = digest.map { String(format: "%02x", $0) }.joined()
        return diskDirectory.appendingPathComponent(name)
    }

    func image(for url: URL, maxPixelSize: Int? = nil) async -> PlatformImage? {
        let memKey = cacheKey(for: url, maxPixelSize: maxPixelSize)
        if let cached = memoryCache.object(forKey: memKey as NSString) {
            return cached
        }

        if let existingTask = inFlight[memKey] {
            return await existingTask.value
        }

        let task = Task<PlatformImage?, Never> {
            let fileURL = diskFileURL(for: url)

            // 1. Check persistent disk cache first (instant offline loads)
            if FileManager.default.fileExists(atPath: fileURL.path),
               let data = try? Data(contentsOf: fileURL),
               let decoded = Self.decodeImage(from: data, maxPixelSize: maxPixelSize) {
                return decoded
            }

            // 2. Fetch from network & persist to disk
            do {
                let data = try await WeddingAPI.shared.fetchRawImageData(from: url)
                try? data.write(to: fileURL, options: .atomic)
                return Self.decodeImage(from: data, maxPixelSize: maxPixelSize)
            } catch {
                return nil
            }
        }

        inFlight[memKey] = task
        let result = await task.value
        inFlight[memKey] = nil

        if let result {
            memoryCache.setObject(result, forKey: memKey as NSString)
        }
        return result
    }

    func prefetch(urls: [URL], maxPixelSize: Int? = nil) {
        for url in urls {
            Task(priority: .utility) {
                _ = await self.image(for: url, maxPixelSize: maxPixelSize)
            }
        }
    }

    func cachedFileURL(for url: URL) async -> URL? {
        let fileURL = diskFileURL(for: url)
        if FileManager.default.fileExists(atPath: fileURL.path) {
            return fileURL
        }
        if let data = try? await WeddingAPI.shared.fetchRawImageData(from: url) {
            try? data.write(to: fileURL, options: .atomic)
            return fileURL
        }
        return nil
    }

    func diskCacheSizeBytes() -> Int64 {
        guard let enumerator = FileManager.default.enumerator(
            at: diskDirectory,
            includingPropertiesForKeys: [.fileSizeKey]
        ) else { return 0 }

        var total: Int64 = 0
        for case let fileURL as URL in enumerator {
            if let size = try? fileURL.resourceValues(forKeys: [.fileSizeKey]).fileSize {
                total += Int64(size)
            }
        }
        return total
    }

    func clearAll() {
        memoryCache.removeAllObjects()
        try? FileManager.default.removeItem(at: diskDirectory)
        try? FileManager.default.createDirectory(at: diskDirectory, withIntermediateDirectories: true)
    }

    private nonisolated static func decodeImage(from data: Data, maxPixelSize: Int?) -> PlatformImage? {
        if let maxPixelSize, maxPixelSize > 0,
           let source = CGImageSourceCreateWithData(data as CFData, nil) {
            let options: [CFString: Any] = [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceShouldCacheImmediately: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: maxPixelSize
            ]
            if let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) {
                #if os(macOS)
                return NSImage(cgImage: cgImage, size: NSSize(width: cgImage.width, height: cgImage.height))
                #else
                return UIImage(cgImage: cgImage)
                #endif
            }
        }
        #if os(macOS)
        return NSImage(data: data)
        #else
        return UIImage(data: data)
        #endif
    }
}

struct CachedWeddingImage: View {
    let url: URL?
    var maxPixelSize: Int? = nil
    var contentMode: ContentMode = .fill

    @State private var loadedImage: PlatformImage?
    @State private var isLoading = true

    var body: some View {
        ZStack {
            if let loadedImage {
                platformSwiftUIImage(loadedImage)
                    .resizable()
                    .aspectRatio(contentMode: contentMode)
                    .transition(.opacity.animation(.easeOut(duration: 0.2)))
            } else if isLoading {
                Rectangle()
                    .fill(WeddingTheme.surfaceElevated)
                    .overlay {
                        ProgressView()
                            .tint(WeddingTheme.gold)
                            .controlSize(.small)
                    }
            } else {
                Rectangle()
                    .fill(WeddingTheme.surfaceElevated)
                    .overlay {
                        Image(systemName: "photo")
                            .foregroundStyle(WeddingTheme.textSecondary.opacity(0.5))
                    }
            }
        }
        .task(id: url) {
            guard let url else {
                loadedImage = nil
                isLoading = false
                return
            }
            isLoading = loadedImage == nil
            let img = await WeddingImageCache.shared.image(for: url, maxPixelSize: maxPixelSize)
            if !Task.isCancelled {
                loadedImage = img
                isLoading = false
            }
        }
    }

    private func platformSwiftUIImage(_ image: PlatformImage) -> Image {
        #if os(macOS)
        Image(nsImage: image)
        #else
        Image(uiImage: image)
        #endif
    }
}
