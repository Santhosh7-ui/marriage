import SwiftUI

struct SettingsView: View {
    @Environment(AppState.self) private var appState
    @State private var urlDraft = ""
    @State private var cacheSizeText = "Calculating..."

    var body: some View {
        Form {
            Section("Wedding Server") {
                TextField("Website URL", text: $urlDraft)
                    #if os(iOS)
                    .keyboardType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    #endif

                Button("Save URL & Reload") {
                    appState.serverURL = urlDraft
                    appState.showToast("Server URL updated")
                    Task {
                        await appState.loadGallery(forceRefresh: true)
                        await appState.loadHighlights(forceRefresh: true)
                        await appState.loadWeddingAlbum(forceRefresh: true)
                    }
                }
                .foregroundStyle(WeddingTheme.gold)
            }

            Section("Offline Photo Cache") {
                HStack {
                    Text("Cached Photos on Device")
                    Spacer()
                    Text(cacheSizeText)
                        .foregroundStyle(.secondary)
                        .monospacedDigit()
                }

                Button("Clear Cached Photos", role: .destructive) {
                    Task {
                        await WeddingImageCache.shared.clearAll()
                        await refreshCacheSize()
                        appState.showToast("Image cache cleared")
                    }
                }
            }

            Section("Account") {
                Button("Sign Out", role: .destructive) {
                    Task { await appState.signOut() }
                }
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .background(WeddingTheme.background)
        .navigationTitle("Settings")
        .onAppear {
            urlDraft = appState.serverURL
        }
        .task {
            await refreshCacheSize()
        }
    }

    private func refreshCacheSize() async {
        let bytes = await WeddingImageCache.shared.diskCacheSizeBytes()
        let formatter = ByteCountFormatter()
        formatter.countStyle = .file
        cacheSizeText = formatter.string(fromByteCount: bytes)
    }
}
