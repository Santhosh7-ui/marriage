// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "WeddingNativeApp",
    platforms: [
        .macOS(.v14),
        .iOS(.v17)
    ],
    products: [
        .executable(name: "WeddingNativeApp", targets: ["WeddingNativeApp"])
    ],
    targets: [
        .executableTarget(
            name: "WeddingNativeApp",
            path: "Sources/WeddingNativeApp",
            resources: [.process("Assets.xcassets")],
            swiftSettings: [.swiftLanguageMode(.v5)]
        )
    ]
)
