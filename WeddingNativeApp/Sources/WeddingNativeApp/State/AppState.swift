import Foundation
import Observation
import SwiftUI

@MainActor
@Observable
final class AppState {
    var serverURL: String {
        didSet { UserDefaults.standard.set(serverURL, forKey: "wedding_server_url") }
    }

    var isAuthenticated: Bool {
        didSet { UserDefaults.standard.set(isAuthenticated, forKey: "wedding_is_authenticated") }
    }

    var userRole: String {
        didSet { UserDefaults.standard.set(userRole, forKey: "wedding_user_role") }
    }

    var isAdmin: Bool { userRole == "admin" }

    var selectedSection: WeddingSection = .highlights

    var galleryPhotos: [PhotoItem] = []
    var carouselPhotos: [PhotoItem] = []
    var weddingAlbumPages: [PhotoItem] = []
    var receptionAlbumPages: [PhotoItem] = []

    var isLoadingGallery = false
    var isLoadingWeddingAlbum = false
    var isLoadingReceptionAlbum = false
    var isLoadingHighlights = false

    var errorMessage: String?
    var toastMessage: String?

    init() {
        self.serverURL = UserDefaults.standard.string(forKey: "wedding_server_url") ?? "https://wedding-gallery-2hx.pages.dev"
        self.isAuthenticated = UserDefaults.standard.bool(forKey: "wedding_is_authenticated")
        self.userRole = UserDefaults.standard.string(forKey: "wedding_user_role") ?? "guest"
    }

    var favoritePhotos: [PhotoItem] {
        galleryPhotos.filter { $0.isFavorite }
    }

    func imageURL(for key: String, thumbnail: Bool) -> URL? {
        WeddingAPI.shared.imageURL(baseURL: serverURL, key: key, thumbnail: thumbnail)
    }

    func showToast(_ message: String) {
        toastMessage = message
        Task {
            try? await Task.sleep(for: .seconds(2.5))
            if toastMessage == message {
                toastMessage = nil
            }
        }
    }

    func signIn(password: String) async throws {
        errorMessage = nil
        let result = try await WeddingAPI.shared.login(baseURL: serverURL, password: password)
        if result.success {
            userRole = result.role
            isAuthenticated = true
            await loadInitialData()
        } else {
            throw WeddingAPIError.unauthorized
        }
    }

    func signOut() async {
        await WeddingAPI.shared.logout(baseURL: serverURL)
        isAuthenticated = false
        userRole = "guest"
        galleryPhotos = []
        carouselPhotos = []
        weddingAlbumPages = []
        receptionAlbumPages = []
    }

    func loadInitialData() async {
        await withTaskGroup(of: Void.self) { group in
            group.addTask { await self.loadGallery() }
            group.addTask { await self.loadHighlights() }
            group.addTask { await self.loadWeddingAlbum() }
        }
    }

    private func handleAPIError(_ error: Error) {
        if case WeddingAPIError.unauthorized = error {
            isAuthenticated = false
            userRole = "guest"
            errorMessage = "Please sign in to view the private gallery."
        } else {
            errorMessage = error.localizedDescription
        }
    }

    func loadGallery(forceRefresh: Bool = false) async {
        if isLoadingGallery { return }
        if !forceRefresh && !galleryPhotos.isEmpty { return }
        isLoadingGallery = true
        defer { isLoadingGallery = false }

        do {
            galleryPhotos = try await WeddingAPI.shared.fetchPhotos(baseURL: serverURL, prefix: nil, forceRefresh: forceRefresh)
            errorMessage = nil
        } catch {
            handleAPIError(error)
        }
    }

    func loadHighlights(forceRefresh: Bool = false) async {
        if isLoadingHighlights { return }
        if !forceRefresh && !carouselPhotos.isEmpty { return }
        isLoadingHighlights = true
        defer { isLoadingHighlights = false }

        do {
            carouselPhotos = try await WeddingAPI.shared.fetchPhotos(baseURL: serverURL, prefix: "carousel/", forceRefresh: forceRefresh)
        } catch {
            if case WeddingAPIError.unauthorized = error {
                handleAPIError(error)
            }
        }
    }

    func loadWeddingAlbum(forceRefresh: Bool = false) async {
        if isLoadingWeddingAlbum { return }
        if !forceRefresh && !weddingAlbumPages.isEmpty { return }
        isLoadingWeddingAlbum = true
        defer { isLoadingWeddingAlbum = false }

        do {
            weddingAlbumPages = try await WeddingAPI.shared.fetchPhotos(baseURL: serverURL, prefix: "album/", forceRefresh: forceRefresh)
        } catch {
            handleAPIError(error)
        }
    }

    func loadReceptionAlbum(forceRefresh: Bool = false) async {
        if isLoadingReceptionAlbum { return }
        if !forceRefresh && !receptionAlbumPages.isEmpty { return }
        isLoadingReceptionAlbum = true
        defer { isLoadingReceptionAlbum = false }

        do {
            receptionAlbumPages = try await WeddingAPI.shared.fetchPhotos(baseURL: serverURL, prefix: "reception/", forceRefresh: forceRefresh)
        } catch {
            handleAPIError(error)
        }
    }

    func favorite(photo: PhotoItem) async {
        guard isAdmin else { return }
        do {
            try await WeddingAPI.shared.favoritePhoto(baseURL: serverURL, key: photo.key)
            showToast("Added to Favorites")
            await loadGallery(forceRefresh: true)
        } catch {
            showToast("Could not favorite: \(error.localizedDescription)")
        }
    }

    func delete(photo: PhotoItem) async {
        guard isAdmin else { return }
        do {
            try await WeddingAPI.shared.deletePhoto(baseURL: serverURL, key: photo.key)
            galleryPhotos.removeAll { $0.key == photo.key }
            showToast("Photo deleted")
        } catch {
            showToast("Could not delete: \(error.localizedDescription)")
        }
    }
}
