import Foundation

struct PhotosResponse: Decodable {
    let photos: [String]
    let role: String?
}

struct AuthResponse: Decodable {
    let success: Bool
    let role: String?
    let error: String?
}

struct ActionResponse: Decodable {
    let success: Bool
    let message: String?
}

enum WeddingSection: String, CaseIterable, Identifiable, Hashable {
    case highlights = "Highlights"
    case gallery = "Gallery"
    case weddingAlbum = "Wedding Album"
    case receptionAlbum = "Reception Album"
    case favorites = "Favorites"
    case settings = "Settings"

    var id: String { rawValue }

    var systemImage: String {
        switch self {
        case .highlights: return "sparkles"
        case .gallery: return "photo.on.rectangle.angled"
        case .weddingAlbum: return "book.closed.fill"
        case .receptionAlbum: return "party.popper.fill"
        case .favorites: return "heart.fill"
        case .settings: return "gearshape.fill"
        }
    }
}

struct PhotoItem: Identifiable, Hashable {
    let key: String
    var id: String { key }

    var isFavorite: Bool {
        key.hasPrefix("favorites/")
    }

    var displayName: String {
        let filename = key.split(separator: "/").last.map(String.init) ?? key
        return filename.replacingOccurrences(of: "_", with: " ")
    }
}
