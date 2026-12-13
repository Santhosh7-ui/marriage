import SwiftUI

enum WeddingTheme {
    static let background = Color(red: 0.04, green: 0.04, blue: 0.05)
    static let surface = Color(red: 0.09, green: 0.09, blue: 0.11)
    static let surfaceElevated = Color(red: 0.13, green: 0.13, blue: 0.16)
    static let gold = Color(red: 0.831, green: 0.686, blue: 0.216)       // #D4AF37
    static let goldSoft = Color(red: 0.902, green: 0.784, blue: 0.459)   // #E6C875
    static let teal = Color(red: 0.314, green: 0.718, blue: 0.620)       // #50B79E
    static let textPrimary = Color(red: 0.96, green: 0.95, blue: 0.93)
    static let textSecondary = Color(red: 0.68, green: 0.66, blue: 0.62)

    static var goldGradient: LinearGradient {
        LinearGradient(
            colors: [goldSoft, gold, Color(red: 0.68, green: 0.52, blue: 0.15)],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
    }
}
