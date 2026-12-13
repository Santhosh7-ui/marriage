import SwiftUI

struct ContentView: View {
    @Environment(AppState.self) private var appState

    var body: some View {
        ZStack(alignment: .top) {
            if !appState.isAuthenticated {
                LoginView()
            } else {
                #if os(macOS)
                macLayout
                #else
                iOSLayout
                #endif
            }

            if let toast = appState.toastMessage {
                Text(toast)
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 18)
                    .padding(.vertical, 10)
                    .background(.ultraThinMaterial, in: Capsule())
                    .overlay(Capsule().stroke(WeddingTheme.gold.opacity(0.4), lineWidth: 1))
                    .shadow(radius: 12)
                    .padding(.top, 16)
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .animation(.easeInOut(duration: 0.25), value: appState.toastMessage)
        .preferredColorScheme(.dark)
        .tint(WeddingTheme.gold)
    }

    #if os(macOS)
    private var macLayout: some View {
        @Bindable var state = appState
        return NavigationSplitView {
            List(WeddingSection.allCases, selection: Binding<WeddingSection?>(
                get: { state.selectedSection },
                set: { if let v = $0 { state.selectedSection = v } }
            )) { section in
                Label(section.rawValue, systemImage: section.systemImage)
                    .tag(section)
            }
            .listStyle(.sidebar)
            .navigationTitle("Santhosh & Ambika")
        } detail: {
            detailView(for: appState.selectedSection)
        }
        .frame(minWidth: 920, minHeight: 620)
    }
    #endif

    #if os(iOS)
    private var iOSLayout: some View {
        @Bindable var state = appState
        return TabView(selection: $state.selectedSection) {
            NavigationStack {
                HighlightsView()
                    .navigationTitle("Santhosh & Ambika")
            }
            .tabItem { Label("Highlights", systemImage: "sparkles") }
            .tag(WeddingSection.highlights)

            NavigationStack {
                GalleryGridView(favoritesOnly: false)
            }
            .tabItem { Label("Gallery", systemImage: "photo.on.rectangle.angled") }
            .tag(WeddingSection.gallery)

            NavigationStack {
                AlbumReaderView(albumType: .wedding)
            }
            .tabItem { Label("Wedding", systemImage: "book.closed.fill") }
            .tag(WeddingSection.weddingAlbum)

            NavigationStack {
                AlbumReaderView(albumType: .reception)
            }
            .tabItem { Label("Reception", systemImage: "party.popper.fill") }
            .tag(WeddingSection.receptionAlbum)

            NavigationStack {
                SettingsView()
            }
            .tabItem { Label("Settings", systemImage: "gearshape.fill") }
            .tag(WeddingSection.settings)
        }
    }
    #endif

    @ViewBuilder
    private func detailView(for section: WeddingSection) -> some View {
        switch section {
        case .highlights:
            HighlightsView()
                .navigationTitle("Highlights")
        case .gallery:
            GalleryGridView(favoritesOnly: false)
        case .weddingAlbum:
            AlbumReaderView(albumType: .wedding)
        case .receptionAlbum:
            AlbumReaderView(albumType: .reception)
        case .favorites:
            GalleryGridView(favoritesOnly: true)
        case .settings:
            SettingsView()
        }
    }
}
