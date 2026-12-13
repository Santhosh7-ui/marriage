import Foundation

enum WeddingAPIError: LocalizedError {
    case invalidBaseURL
    case unauthorized
    case serverError(Int, String)
    case decodingError

    var errorDescription: String? {
        switch self {
        case .invalidBaseURL:
            return "Invalid website URL. Check Settings and enter your wedding site URL."
        case .unauthorized:
            return "Incorrect password or session expired. Please sign in again."
        case .serverError(let code, let message):
            return "Server error (\(code)): \(message)"
        case .decodingError:
            return "Could not read response from server."
        }
    }
}

final class WeddingAPI: @unchecked Sendable {
    static let shared = WeddingAPI()

    private let session: URLSession

    private init() {
        let config = URLSessionConfiguration.default
        config.httpCookieAcceptPolicy = .always
        config.httpShouldSetCookies = true
        config.requestCachePolicy = .returnCacheDataElseLoad
        config.urlCache = URLCache(
            memoryCapacity: 64 * 1024 * 1024,
            diskCapacity: 512 * 1024 * 1024,
            diskPath: "WeddingURLCache"
        )
        config.timeoutIntervalForRequest = 30
        self.session = URLSession(configuration: config)
    }

    func normalizedBaseURL(from raw: String) -> URL? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard !trimmed.isEmpty else { return nil }
        if trimmed.hasPrefix("http://") || trimmed.hasPrefix("https://") {
            return URL(string: trimmed)
        }
        return URL(string: "https://\(trimmed)")
    }

    func imageURL(baseURL: String, key: String, thumbnail: Bool) -> URL? {
        guard let base = normalizedBaseURL(from: baseURL),
              var components = URLComponents(url: base.appendingPathComponent("api/image"), resolvingAgainstBaseURL: false)
        else { return nil }

        var items = [URLQueryItem(name: "key", value: key)]
        if thumbnail {
            items.append(URLQueryItem(name: "thumb", value: "true"))
        }
        components.queryItems = items
        return components.url
    }

    func login(baseURL: String, password: String) async throws -> (success: Bool, role: String) {
        guard let base = normalizedBaseURL(from: baseURL) else {
            throw WeddingAPIError.invalidBaseURL
        }
        let url = base.appendingPathComponent("api/login")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["password": password])

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw WeddingAPIError.decodingError
        }
        if http.statusCode == 401 {
            throw WeddingAPIError.unauthorized
        }
        guard (200...299).contains(http.statusCode) else {
            let msg = String(data: data, encoding: .utf8) ?? "Unknown error"
            throw WeddingAPIError.serverError(http.statusCode, msg)
        }
        let decoded = try JSONDecoder().decode(AuthResponse.self, from: data)
        return (decoded.success, decoded.role ?? "guest")
    }

    func logout(baseURL: String) async {
        guard let base = normalizedBaseURL(from: baseURL) else { return }
        var request = URLRequest(url: base.appendingPathComponent("api/logout"))
        request.httpMethod = "POST"
        _ = try? await session.data(for: request)
    }

    func fetchPhotos(baseURL: String, prefix: String? = nil, forceRefresh: Bool = false) async throws -> [PhotoItem] {
        guard let base = normalizedBaseURL(from: baseURL),
              var components = URLComponents(url: base.appendingPathComponent("api/photos"), resolvingAgainstBaseURL: false)
        else {
            throw WeddingAPIError.invalidBaseURL
        }
        if let prefix, !prefix.isEmpty {
            components.queryItems = [URLQueryItem(name: "prefix", value: prefix)]
        }
        guard let url = components.url else {
            throw WeddingAPIError.invalidBaseURL
        }

        var request = URLRequest(url: url)
        request.cachePolicy = .reloadIgnoringLocalCacheData

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw WeddingAPIError.decodingError
        }
        if http.statusCode == 401 {
            throw WeddingAPIError.unauthorized
        }
        guard (200...299).contains(http.statusCode) else {
            let msg = String(data: data, encoding: .utf8) ?? "Unknown error"
            throw WeddingAPIError.serverError(http.statusCode, msg)
        }

        let decoded = try JSONDecoder().decode(PhotosResponse.self, from: data)
        return decoded.photos.map { PhotoItem(key: $0) }
    }

    func favoritePhoto(baseURL: String, key: String) async throws {
        guard let base = normalizedBaseURL(from: baseURL) else {
            throw WeddingAPIError.invalidBaseURL
        }
        var request = URLRequest(url: base.appendingPathComponent("api/photos"))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["key": key, "action": "favorite"])

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw WeddingAPIError.decodingError
        }
        if http.statusCode == 401 {
            throw WeddingAPIError.unauthorized
        }
        guard (200...299).contains(http.statusCode) else {
            let msg = String(data: data, encoding: .utf8) ?? "Unknown error"
            throw WeddingAPIError.serverError(http.statusCode, msg)
        }
    }

    func deletePhoto(baseURL: String, key: String) async throws {
        guard let base = normalizedBaseURL(from: baseURL),
              var components = URLComponents(url: base.appendingPathComponent("api/photos"), resolvingAgainstBaseURL: false)
        else {
            throw WeddingAPIError.invalidBaseURL
        }
        components.queryItems = [URLQueryItem(name: "key", value: key)]
        guard let url = components.url else { throw WeddingAPIError.invalidBaseURL }

        var request = URLRequest(url: url)
        request.httpMethod = "DELETE"

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw WeddingAPIError.decodingError
        }
        if http.statusCode == 401 || http.statusCode == 403 {
            throw WeddingAPIError.unauthorized
        }
        guard (200...299).contains(http.statusCode) else {
            let msg = String(data: data, encoding: .utf8) ?? "Unknown error"
            throw WeddingAPIError.serverError(http.statusCode, msg)
        }
    }

    func fetchRawImageData(from url: URL) async throws -> Data {
        let request = URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad)
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw WeddingAPIError.serverError((response as? HTTPURLResponse)?.statusCode ?? 500, "Failed to download image")
        }
        return data
    }
}
