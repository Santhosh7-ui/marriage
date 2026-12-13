import SwiftUI

enum AlbumType {
    case wedding
    case reception

    var title: String {
        switch self {
        case .wedding: return "Wedding Album"
        case .reception: return "Reception Album"
        }
    }
}

struct AlbumReaderView: View {
    @Environment(AppState.self) private var appState
    let albumType: AlbumType

    @State private var continuousMode = false
    @State private var currentPage = 0

    private var pages: [PhotoItem] {
        switch albumType {
        case .wedding: return appState.weddingAlbumPages
        case .reception: return appState.receptionAlbumPages
        }
    }

    private var isLoading: Bool {
        switch albumType {
        case .wedding: return appState.isLoadingWeddingAlbum
        case .reception: return appState.isLoadingReceptionAlbum
        }
    }

    var body: some View {
        Group {
            if isLoading && pages.isEmpty {
                VStack(spacing: 12) {
                    ProgressView().tint(WeddingTheme.gold)
                    Text("Opening \(albumType.title)...")
                        .font(.subheadline)
                        .foregroundStyle(WeddingTheme.textSecondary)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if pages.isEmpty {
                ContentUnavailableView(
                    "No Album Pages",
                    systemImage: "book.closed",
                    description: Text("Pull to refresh or check your website URL in Settings.")
                )
            } else if continuousMode {
                continuousScrollView
            } else {
                pagedSpreadView
            }
        }
        .background(WeddingTheme.background)
        .navigationTitle(albumType.title)
        .toolbar {
            ToolbarItem(placement: .automatic) {
                Picker("Reading Mode", selection: $continuousMode) {
                    Label("Pages", systemImage: "book.pages").tag(false)
                    Label("Scroll", systemImage: "scroll").tag(true)
                }
                .pickerStyle(.segmented)
            }
        }
        .task {
            switch albumType {
            case .wedding: await appState.loadWeddingAlbum()
            case .reception: await appState.loadReceptionAlbum()
            }
        }
        .task(id: currentPage) {
            prefetchNearbyPages()
        }
    }

    private var pagedSpreadView: some View {
        VStack(spacing: 16) {
            if pages.indices.contains(currentPage) {
                CachedWeddingImage(
                    url: appState.imageURL(for: pages[currentPage].key, thumbnail: false),
                    contentMode: .fit
                )
                .clipShape(RoundedRectangle(cornerRadius: 16))
                .overlay(
                    RoundedRectangle(cornerRadius: 16)
                        .stroke(WeddingTheme.gold.opacity(0.25), lineWidth: 1)
                )
                .shadow(color: .black.opacity(0.6), radius: 20, y: 10)
                .padding(.horizontal, 20)
                .padding(.top, 12)
                .gesture(
                    DragGesture(minimumDistance: 35)
                        .onEnded { value in
                            if value.translation.width < -45, currentPage < pages.count - 1 {
                                withAnimation(.snappy) { currentPage += 1 }
                            } else if value.translation.width > 45, currentPage > 0 {
                                withAnimation(.snappy) { currentPage -= 1 }
                            }
                        }
                )
            }

            // Page controls + quick scrubber
            HStack(spacing: 16) {
                Button {
                    if currentPage > 0 {
                        withAnimation(.snappy) { currentPage -= 1 }
                    }
                } label: {
                    Image(systemName: "chevron.left")
                        .padding(10)
                        .background(WeddingTheme.surfaceElevated, in: Circle())
                }
                .buttonStyle(.plain)
                .disabled(currentPage == 0)

                if pages.count > 1 {
                    Slider(
                        value: Binding(
                            get: { Double(currentPage) },
                            set: { currentPage = Int($0.rounded()) }
                        ),
                        in: 0...Double(pages.count - 1),
                        step: 1
                    )
                    .tint(WeddingTheme.gold)
                }

                Text("Page \(currentPage + 1) / \(pages.count)")
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(WeddingTheme.textSecondary)
                    .frame(minWidth: 82)

                Button {
                    if currentPage < pages.count - 1 {
                        withAnimation(.snappy) { currentPage += 1 }
                    }
                } label: {
                    Image(systemName: "chevron.right")
                        .padding(10)
                        .background(WeddingTheme.surfaceElevated, in: Circle())
                }
                .buttonStyle(.plain)
                .disabled(currentPage >= pages.count - 1)
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 16)
        }
        .onKeyPress(.rightArrow) {
            if currentPage < pages.count - 1 { currentPage += 1 }
            return .handled
        }
        .onKeyPress(.leftArrow) {
            if currentPage > 0 { currentPage -= 1 }
            return .handled
        }
    }

    private var continuousScrollView: some View {
        ScrollView {
            LazyVStack(spacing: 24) {
                ForEach(Array(pages.enumerated()), id: \.element.id) { index, page in
                    VStack(alignment: .trailing, spacing: 6) {
                        CachedWeddingImage(
                            url: appState.imageURL(for: page.key, thumbnail: false),
                            contentMode: .fit
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                        .overlay(
                            RoundedRectangle(cornerRadius: 14)
                                .stroke(WeddingTheme.gold.opacity(0.18), lineWidth: 1)
                        )

                        Text("Page \(index + 1) of \(pages.count)")
                            .font(.caption2.monospacedDigit())
                            .foregroundStyle(WeddingTheme.textSecondary)
                    }
                }
            }
            .padding(20)
        }
    }

    private func prefetchNearbyPages() {
        guard !pages.isEmpty else { return }
        let nextPages = [currentPage + 1, currentPage + 2, currentPage - 1]
            .filter { pages.indices.contains($0) }
        let urls = nextPages.compactMap {
            appState.imageURL(for: pages[$0].key, thumbnail: false)
        }
        Task {
            await WeddingImageCache.shared.prefetch(urls: urls)
        }
    }
}
