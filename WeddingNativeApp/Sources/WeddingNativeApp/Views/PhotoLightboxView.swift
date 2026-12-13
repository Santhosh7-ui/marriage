import SwiftUI

struct PhotoLightboxView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss

    let photos: [PhotoItem]
    @State private var currentIndex: Int
    @State private var scale: CGFloat = 1.0
    @State private var lastScale: CGFloat = 1.0
    @State private var offset: CGSize = .zero
    @State private var lastOffset: CGSize = .zero
    @State private var shareFileURL: URL?

    init(photos: [PhotoItem], startIndex: Int) {
        self.photos = photos
        _currentIndex = State(initialValue: max(0, min(startIndex, max(0, photos.count - 1))))
    }

    private var currentPhoto: PhotoItem? {
        guard photos.indices.contains(currentIndex) else { return nil }
        return photos[currentIndex]
    }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            if let photo = currentPhoto {
                CachedWeddingImage(
                    url: appState.imageURL(for: photo.key, thumbnail: false),
                    maxPixelSize: nil,
                    contentMode: .fit
                )
                .scaleEffect(scale)
                .offset(offset)
                .gesture(
                    MagnificationGesture()
                        .onChanged { value in
                            scale = max(1.0, min(4.0, lastScale * value))
                        }
                        .onEnded { _ in
                            lastScale = scale
                            if scale <= 1.02 {
                                withAnimation(.spring(duration: 0.25)) {
                                    resetZoom()
                                }
                            }
                        }
                )
                .simultaneousGesture(
                    DragGesture()
                        .onChanged { value in
                            if scale > 1.05 {
                                offset = CGSize(
                                    width: lastOffset.width + value.translation.width,
                                    height: lastOffset.height + value.translation.height
                                )
                            }
                        }
                        .onEnded { value in
                            if scale > 1.05 {
                                lastOffset = offset
                            } else if value.translation.width < -60 {
                                goNext()
                            } else if value.translation.width > 60 {
                                goPrevious()
                            }
                        }
                )
                .onTapGesture(count: 2) {
                    withAnimation(.spring(duration: 0.25)) {
                        if scale > 1.1 {
                            resetZoom()
                        } else {
                            scale = 2.2
                            lastScale = 2.2
                        }
                    }
                }
                .padding()
            }

            // Overlay controls
            VStack {
                topBar
                Spacer()
                bottomBar
            }
            .padding(16)
        }
        .task(id: currentIndex) {
            prefetchAdjacent()
            await prepareShareURL()
        }
        .onKeyPress(.rightArrow) {
            goNext()
            return .handled
        }
        .onKeyPress(.leftArrow) {
            goPrevious()
            return .handled
        }
        .onKeyPress(.escape) {
            dismiss()
            return .handled
        }
    }

    private var topBar: some View {
        HStack {
            Text("\(currentIndex + 1) / \(photos.count)")
                .font(.subheadline.monospacedDigit().weight(.medium))
                .foregroundStyle(.white)
                .padding(.horizontal, 12)
                .padding(.vertical, 6)
                .background(.ultraThinMaterial, in: Capsule())

            Spacer()

            HStack(spacing: 10) {
                if appState.isAdmin, let photo = currentPhoto {
                    Button {
                        Task { await appState.favorite(photo: photo) }
                    } label: {
                        Image(systemName: photo.isFavorite ? "heart.fill" : "heart")
                            .foregroundStyle(photo.isFavorite ? .pink : .white)
                            .padding(10)
                            .background(.ultraThinMaterial, in: Circle())
                    }
                    .buttonStyle(.plain)
                    .help("Favorite photo (Admin)")

                    Button {
                        Task {
                            await appState.delete(photo: photo)
                            dismiss()
                        }
                    } label: {
                        Image(systemName: "trash")
                            .foregroundStyle(.red.opacity(0.9))
                            .padding(10)
                            .background(.ultraThinMaterial, in: Circle())
                    }
                    .buttonStyle(.plain)
                    .help("Delete photo (Admin)")
                }

                if let shareFileURL {
                    ShareLink(item: shareFileURL) {
                        Image(systemName: "square.and.arrow.up")
                            .foregroundStyle(.white)
                            .padding(10)
                            .background(.ultraThinMaterial, in: Circle())
                    }
                    .buttonStyle(.plain)
                    .help("Share or save photo")
                }

                Button {
                    dismiss()
                } label: {
                    Image(systemName: "xmark")
                        .foregroundStyle(.white)
                        .padding(10)
                        .background(.ultraThinMaterial, in: Circle())
                }
                .buttonStyle(.plain)
                .help("Close")
            }
        }
    }

    private var bottomBar: some View {
        HStack(spacing: 24) {
            Button(action: goPrevious) {
                Image(systemName: "chevron.left")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(.white)
                    .padding(12)
                    .background(.ultraThinMaterial, in: Circle())
            }
            .buttonStyle(.plain)

            if let photo = currentPhoto {
                Text(photo.displayName)
                    .font(.caption)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
            }

            Button(action: goNext) {
                Image(systemName: "chevron.right")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(.white)
                    .padding(12)
                    .background(.ultraThinMaterial, in: Circle())
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
        .background(.black.opacity(0.45), in: Capsule())
    }

    private func goNext() {
        guard !photos.isEmpty else { return }
        resetZoom()
        currentIndex = (currentIndex + 1) % photos.count
    }

    private func goPrevious() {
        guard !photos.isEmpty else { return }
        resetZoom()
        currentIndex = (currentIndex - 1 + photos.count) % photos.count
    }

    private func resetZoom() {
        scale = 1.0
        lastScale = 1.0
        offset = .zero
        lastOffset = .zero
    }

    private func prefetchAdjacent() {
        guard !photos.isEmpty else { return }
        let indices = [
            (currentIndex + 1) % photos.count,
            (currentIndex - 1 + photos.count) % photos.count,
            (currentIndex + 2) % photos.count
        ]
        let urls = indices.compactMap { idx in
            appState.imageURL(for: photos[idx].key, thumbnail: false)
        }
        Task {
            await WeddingImageCache.shared.prefetch(urls: urls)
        }
    }

    private func prepareShareURL() async {
        shareFileURL = nil
        guard let photo = currentPhoto,
              let url = appState.imageURL(for: photo.key, thumbnail: false)
        else { return }
        shareFileURL = await WeddingImageCache.shared.cachedFileURL(for: url)
    }
}
