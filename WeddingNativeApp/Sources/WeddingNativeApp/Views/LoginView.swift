import SwiftUI

struct LoginView: View {
    @Environment(AppState.self) private var appState
    @State private var serverURLInput: String = ""
    @State private var password: String = ""
    @State private var isSubmitting = false
    @State private var localError: String?

    var body: some View {
        ZStack {
            WeddingTheme.background.ignoresSafeArea()

            // Soft radial ambient glow
            RadialGradient(
                colors: [WeddingTheme.gold.opacity(0.18), .clear],
                center: .top,
                startRadius: 20,
                endRadius: 500
            )
            .ignoresSafeArea()

            VStack(spacing: 28) {
                VStack(spacing: 10) {
                    Text("17 · 03 · 2024")
                        .font(.caption.weight(.semibold))
                        .tracking(4)
                        .foregroundStyle(WeddingTheme.gold)

                    Text("Santhosh & Ambika")
                        .font(.system(size: 38, weight: .bold, design: .serif))
                        .foregroundStyle(WeddingTheme.goldGradient)
                        .multilineTextAlignment(.center)

                    Text("Private Wedding Gallery")
                        .font(.subheadline)
                        .foregroundStyle(WeddingTheme.textSecondary)
                }

                VStack(spacing: 16) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Website URL")
                            .font(.caption.weight(.medium))
                            .foregroundStyle(WeddingTheme.textSecondary)
                        TextField("https://your-wedding-site.pages.dev", text: $serverURLInput)
                            .textFieldStyle(.plain)
                            .padding(12)
                            .background(WeddingTheme.surfaceElevated, in: RoundedRectangle(cornerRadius: 12))
                            .overlay(
                                RoundedRectangle(cornerRadius: 12)
                                    .stroke(WeddingTheme.gold.opacity(0.25), lineWidth: 1)
                            )
                            .foregroundStyle(WeddingTheme.textPrimary)
                            #if os(iOS)
                            .keyboardType(.URL)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            #endif
                    }

                    VStack(alignment: .leading, spacing: 6) {
                        Text("Guest Password")
                            .font(.caption.weight(.medium))
                            .foregroundStyle(WeddingTheme.textSecondary)
                        SecureField("Enter invitation password", text: $password)
                            .textFieldStyle(.plain)
                            .padding(12)
                            .background(WeddingTheme.surfaceElevated, in: RoundedRectangle(cornerRadius: 12))
                            .overlay(
                                RoundedRectangle(cornerRadius: 12)
                                    .stroke(WeddingTheme.gold.opacity(0.25), lineWidth: 1)
                            )
                            .foregroundStyle(WeddingTheme.textPrimary)
                            .onSubmit { submit() }
                    }

                    if let localError {
                        Text(localError)
                            .font(.footnote)
                            .foregroundStyle(.red.opacity(0.9))
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }

                    Button(action: submit) {
                        HStack(spacing: 8) {
                            if isSubmitting {
                                ProgressView()
                                    .controlSize(.small)
                                    .tint(.black)
                            }
                            Text(isSubmitting ? "Signing In..." : "Enter Gallery")
                                .font(.headline.weight(.semibold))
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(WeddingTheme.goldGradient, in: RoundedRectangle(cornerRadius: 14))
                        .foregroundStyle(.black)
                    }
                    .buttonStyle(.plain)
                    .disabled(isSubmitting || serverURLInput.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)
                    .padding(.top, 4)
                }
                .padding(24)
                .background(WeddingTheme.surface, in: RoundedRectangle(cornerRadius: 20))
                .overlay(
                    RoundedRectangle(cornerRadius: 20)
                        .stroke(WeddingTheme.gold.opacity(0.2), lineWidth: 1)
                )
                .frame(maxWidth: 420)
            }
            .padding(24)
        }
        .onAppear {
            serverURLInput = appState.serverURL
        }
    }

    private func submit() {
        localError = nil
        appState.serverURL = serverURLInput
        isSubmitting = true
        Task {
            defer { isSubmitting = false }
            do {
                try await appState.signIn(password: password)
            } catch {
                localError = error.localizedDescription
            }
        }
    }
}
