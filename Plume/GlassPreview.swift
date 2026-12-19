import SwiftUI

/// Aperçu du vrai Liquid Glass d'Apple sur des boutons dessinés par l'app (barre d'outils, bouton rond,
/// barre des sections), au-dessus d'une page de texte. Ouvert seulement au lancement avec -plumeGlassPreview YES
/// (captures automatiques), pour valider le rendu avant de refaire toutes les barres.
struct GlassPreview: View {
    @StateObject private var model = PlumeModel()

    var body: some View {
        ZStack(alignment: .top) {
            page
            VStack(spacing: 14) {
                toolbar
                HStack {
                    Spacer()
                    round("gearshape")
                }
                .padding(.horizontal, 16)
            }
            .padding(.top, 8)
            SectionBar(model: model)
        }
        .onAppear {
            model.libOpen = true
            model.libKind = "docs"
            model.tabColors = [Color(red: 1, green: 0.23, blue: 0.19), Color(red: 1, green: 0.58, blue: 0),
                               Color(red: 0.16, green: 0.69, blue: 0.3), Color(red: 0.1, green: 0.63, blue: 0.88)]
        }
    }

    /// Page derrière : du texte et des couleurs, pour voir la déformation du verre
    private var page: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Color.clear.frame(height: 130)
                Text("Bienvenue dans Plume").font(.system(size: 34, weight: .bold, design: .serif))
                Text("Ceci est un texte d'exemple. Le verre des boutons au-dessus déforme ce qui passe dessous, comme dans les apps d'Apple.")
                    .font(.system(size: 19, design: .serif))
                HStack(spacing: 10) {
                    ForEach([Color.red, .orange, .green, .blue, .purple], id: \.self) { c in
                        RoundedRectangle(cornerRadius: 10).fill(c.gradient).frame(height: 60)
                    }
                }
                ForEach(0..<8) { i in
                    Text("Paragraphe \(i + 1). Surlignez au marqueur, en aplat ou avec un contour ; soulignez en ondulé, en double, en pointillé.")
                        .font(.system(size: 19, design: .serif))
                }
            }
            .padding(24)
        }
        .background(Color(red: 1, green: 0.97, blue: 0.93))
        .ignoresSafeArea()
    }

    /// Barre d'outils : groupes de boutons dans des bulles en verre
    private var toolbar: some View {
        GlassGroupPreview {
            HStack(spacing: 10) {
                group(["square.grid.2x2", "sidebar.left"])
                group(["arrow.uturn.backward", "arrow.uturn.forward"])
                group(["bold", "italic", "underline", "textformat.size"])
                group(["sparkle", "ellipsis"])
            }
            .padding(.horizontal, 12)
        }
    }

    private func group(_ icons: [String]) -> some View {
        HStack(spacing: 0) {
            ForEach(icons, id: \.self) { n in
                Button {} label: {
                    Image(systemName: n)
                        .font(.system(size: 17, weight: .medium))
                        .frame(width: 40, height: 40)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(4)
        .modifier(PreviewGlass())
    }

    private func round(_ icon: String) -> some View {
        Button {} label: {
            Image(systemName: icon)
                .font(.system(size: 19, weight: .medium))
                .frame(width: 48, height: 48)
        }
        .buttonStyle(.plain)
        .modifier(PreviewGlass())
    }
}

private struct PreviewGlass: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            content.glassEffect(.regular.interactive(), in: Capsule())
        } else {
            content.background(.ultraThinMaterial, in: Capsule())
        }
    }
}

private struct GlassGroupPreview<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            GlassEffectContainer(spacing: 10) { content }
        } else {
            content
        }
    }
}
