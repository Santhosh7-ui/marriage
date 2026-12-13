import SwiftUI

@main
struct WeddingNativeApp: App {
    @State private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(appState)
        }
        #if os(macOS)
        .windowStyle(.automatic)
        .defaultSize(width: 1180, height: 780)
        #endif
    }
}
