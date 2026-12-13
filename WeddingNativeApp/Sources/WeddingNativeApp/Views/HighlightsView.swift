import SwiftUI

struct HighlightsView: View {
    @Environment(AppState.self) private var appState
    @State private var selectedLightboxIndex: Int?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 32) {
                heroBanner

                if !appState.carouselPhotos.isEmpty {
                    featuredCarousel
                }

                quickAccessSection

                if !appState.weddingAlbumPages.isEmpty {
                    glimpsesGrid
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 24)
        }
        .background(WeddingTheme.background)
        .task {
            await appState.loadInitialData()
        }
        .refreshable {
            await appState.loadGallery(forceRefresh: true)
            await appState.loadHighlights(forceRefresh: true)
            await appState.loadWeddingAlbum(forceRefresh: true)
        }
        .sheet(isPresented: Binding(
            get: { selectedLightboxIndex != nil },
            set: { if !$0 { selectedLightboxIndex = nil } }
        )) {
            if let idx = selectedLightboxIndex {
                PhotoLightboxView(photos: appState.carouselPhotos, startIndex: idx)
                    #if os(macOS)
                    .frame(minWidth: 860, minHeight: 620)
                    #endif
            }
        }
    }

    private var heroBanner: some View {
        ZStack(alignment: .bottomLeading) {
            RoundedRectangle(cornerRadius: 24)
                .fill(
                    LinearGradient(
                        colors: [
                            WeddingTheme.gold.opacity(0.24),
                            WeddingTheme.surface,
                            WeddingTheme.teal.opacity(0.14)
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 24)
                        .stroke(WeddingTheme.gold.opacity(0.28), lineWidth: 1)
                )

            VStack(alignment: .leading, spacing: 10) {
                Text("17 · 03 · 2024")
                    .font(.caption.weight(.semibold))
                    .tracking(4)
                    .foregroundStyle(WeddingTheme.gold)

                Text("Santhosh & Ambika")
                    .font(.system(size: 36, weight: .bold, design: .serif))
                    .foregroundStyle(WeddingTheme.goldGradient)

                Text("Every cherished moment — cached natively for instant viewing on Mac and iPhone.")
                    .font(.subheadline)
                    .foregroundStyle(WeddingTheme.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)

                HStack(spacing: 12) {
                    statPill(count: appState.galleryPhotos.count, label: "Photos")
                    statPill(count: appState.weddingAlbumPages.count, label: "Album Pages")
                    statPill(count: appState.favoritePhotos.count, label: "Favorites")
                }
                .padding(.top, 6)
            }
            .padding(28)
        }
        .frame(maxWidth: .infinity)
    }

    private func statPill(count: Int, label: String) -> some View {
        HStack(spacing: 6) {
            Text("\(count)")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(WeddingTheme.goldSoft)
            Text(label)
                .font(.caption)
                .foregroundStyle(WeddingTheme.textSecondary)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 6)
        .background(WeddingTheme.background.opacity(0.6), in: Capsule())
        .overlay(Capsule().stroke(WeddingTheme.gold.opacity(0.2), lineWidth: 1))
    }

    private var featuredCarousel: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Featured Moments")
                .font(.title2.weight(.semibold))
                .foregroundStyle(WeddingTheme.textPrimary)

            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 16) {
                    ForEach(Array(appState.carouselPhotos.enumerated()), id: \.element.id) { index, photo in
                        Button {
                            selectedLightboxIndex = index
                        } label: {
                            CachedWeddingImage(
                                url: appState.imageURL(for: photo.key, thumbnail: true),
                                maxPixelSize: 700,
                                contentMode: .fill
                            )
                            .frame(width: 240, height: 320)
                            .clipShape(RoundedRectangle(cornerRadius: 18))
                            .overlay(
                                RoundedRectangle(cornerRadius: 18)
                                    .stroke(WeddingTheme.gold.opacity(0.25), lineWidth: 1)
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.vertical, 2)
            }
        }
    }

    private var quickAccessSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Collections")
                .font(.title2.weight(.semibold))
                .foregroundStyle(WeddingTheme.textPrimary)

            LazyVGrid(columns: [GridItem(.adaptive(minimum: 220), spacing: 16)], spacing: 16) {
                collectionCard(
                    title: "Full Gallery",
                    subtitle: "\(appState.galleryPhotos.count) memories",
                    icon: "photo.on.rectangle.angled",
                    section: .gallery
                )
                collectionCard(
                    title: "Wedding Album",
                    subtitle: "Interactive spread viewer",
                    icon: "book.closed.fill",
                    section: .weddingAlbum
                )
                collectionCard(
                    title: "Reception Album",
                    subtitle: "Evening celebrations",
                    icon: "party.popper.fill",
                    section: .receptionAlbum
                )
                collectionCard(
                    title: "Favorites",
                    subtitle: "\(appState.favoritePhotos.count) starred picks",
                    icon: "heart.fill",
                    section: .favorites
                )
            }
        }
    }

    private func collectionCard(title: String, subtitle: String, icon: String, section: WeddingSection) -> some View {
        Button {
            appState.selectedSection = section
        } label: {
            HStack(spacing: 14) {
                Image(systemName: icon)
                    .font(.title2)
                    .foregroundStyle(WeddingTheme.gold)
                    .frame(width: 44, height: 44)
                    .background(WeddingTheme.gold.opacity(0.12), in: RoundedRectangle(cornerRadius: 12))

                VStack(alignment: .leading, spacing: 4) {
                    Text(title)
                        .font(.headline)
                        .foregroundStyle(WeddingTheme.textPrimary)
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(WeddingTheme.textSecondary)
                }

                Spacer()

                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(WeddingTheme.textSecondary)
            }
            .padding(16)
            .background(WeddingTheme.surface, in: RoundedRectangle(cornerRadius: 16))
            .overlay(
                RoundedRectangle(cornerRadius: 16)
                    .stroke(WeddingTheme.gold.opacity(0.18), lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private var glimpsesGrid: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text("Glimpses of Forever")
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(WeddingTheme.textPrimary)
                Spacer()
                Button("Open Album") {
                    appState.selectedSection = .weddingAlbum
                }
                .font(.subheadline.weight(.medium))
                .foregroundStyle(WeddingTheme.gold)
                .buttonStyle(.plain)
            }

            LazyVGrid(columns: [GridItem(.adaptive(minimum: 260), spacing: 16)], spacing: 16) {
                ForEach(Array(appState.weddingAlbumPages.prefix(6))) { page in
                    Button {
                        appState.selectedSection = .weddingAlbum
                    } label: {
                        CachedWeddingImage(
                            url: appState.imageURL(for: page.key, thumbnail: true),
                            maxPixelSize: 800,
                            contentMode: .fill
                        )
                        .frame(height: 190)
                        .frame(maxWidth: .infinity)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                        .overlay(
                            RoundedRectangle(cornerRadius: 14)
                                .stroke(WeddingTheme.gold.opacity(0.22), lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}
