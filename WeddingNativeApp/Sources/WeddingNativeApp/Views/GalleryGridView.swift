import SwiftUI

struct GalleryGridView: View {
    @Environment(AppState.self) private var appState
    let favoritesOnly: Bool

    @State private var selectedIndex: Int?
    @State private var searchText = ""

    private var displayedPhotos: [PhotoItem] {
        let base = favoritesOnly ? appState.favoritePhotos : appState.galleryPhotos
        guard !searchText.isEmpty else { return base }
        return base.filter { $0.displayName.localizedCaseInsensitiveContains(searchText) }
    }

    private let columns = [
        GridItem(.adaptive(minimum: 150, maximum: 240), spacing: 10)
    ]

    var body: some View {
        Group {
            if appState.isLoadingGallery && displayedPhotos.isEmpty {
                VStack(spacing: 12) {
                    ProgressView()
                        .tint(WeddingTheme.gold)
                    Text("Loading memories...")
                        .font(.subheadline)
                        .foregroundStyle(WeddingTheme.textSecondary)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if let error = appState.errorMessage, displayedPhotos.isEmpty {
                VStack(spacing: 14) {
                    Image(systemName: "wifi.exclamationmark")
                        .font(.largeTitle)
                        .foregroundStyle(WeddingTheme.gold)
                    Text(error)
                        .font(.subheadline)
                        .foregroundStyle(WeddingTheme.textSecondary)
                        .multilineTextAlignment(.center)
                    Button("Retry") {
                        Task { await appState.loadGallery(forceRefresh: true) }
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(WeddingTheme.gold)
                }
                .padding()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if displayedPhotos.isEmpty {
                ContentUnavailableView(
                    favoritesOnly ? "No Favorites Yet" : "No Photos Found",
                    systemImage: favoritesOnly ? "heart.slash" : "photo.on.rectangle",
                    description: Text(favoritesOnly
                        ? "Tap the heart icon on any photo to save it to Favorites."
                        : "Pull to refresh or check your website URL in Settings.")
                )
            } else {
                ScrollView {
                    LazyVGrid(columns: columns, spacing: 10) {
                        ForEach(Array(displayedPhotos.enumerated()), id: \.element.id) { index, photo in
                            Button {
                                selectedIndex = index
                            } label: {
                                ZStack(alignment: .topTrailing) {
                                    CachedWeddingImage(
                                        url: appState.imageURL(for: photo.key, thumbnail: true),
                                        maxPixelSize: 480,
                                        contentMode: .fill
                                    )
                                    .frame(minHeight: 160, maxHeight: 220)
                                    .clipped()
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 12)
                                            .stroke(WeddingTheme.gold.opacity(0.14), lineWidth: 1)
                                    )

                                    if photo.isFavorite {
                                        Image(systemName: "heart.fill")
                                            .font(.caption)
                                            .foregroundStyle(.pink)
                                            .padding(6)
                                            .background(.ultraThinMaterial, in: Circle())
                                            .padding(6)
                                    }
                                }
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(14)
                }
                .refreshable {
                    await appState.loadGallery(forceRefresh: true)
                }
            }
        }
        .background(WeddingTheme.background)
        .navigationTitle(favoritesOnly ? "Favorites" : "Gallery")
        .searchable(text: $searchText, prompt: "Filter photos")
        .toolbar {
            ToolbarItem(placement: .automatic) {
                Button {
                    Task { await appState.loadGallery(forceRefresh: true) }
                } label: {
                    Image(systemName: "arrow.clockwise")
                }
                .help("Refresh photos")
            }
        }
        .task {
            await appState.loadGallery()
        }
        .sheet(isPresented: Binding(
            get: { selectedIndex != nil },
            set: { if !$0 { selectedIndex = nil } }
        )) {
            if let idx = selectedIndex {
                PhotoLightboxView(photos: displayedPhotos, startIndex: idx)
                    #if os(macOS)
                    .frame(minWidth: 900, minHeight: 640)
                    #endif
            }
        }
    }
}
