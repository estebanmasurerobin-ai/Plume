import SwiftUI

/// Plume : l'app native (Mac, iPad, iPhone) qui embarque la page Plume.
/// La page web (dossier Web/) est servie en local par `PlumeSchemeHandler` sous l'adresse plume://app/,
/// et `PlumeBridge` lui donne ce que le web ne sait pas faire (fichiers, Pencil, Apple Intelligence, impression…).
@main
struct PlumeApp: App {
    #if os(macOS)
    @NSApplicationDelegateAdaptor(MacAppDelegate.self) private var appDelegate
    #endif

    var body: some Scene {
        WindowGroup {
            Group {
                if UserDefaults.standard.bool(forKey: "plumeGlassPreview") { GlassPreview() } else { ContentView() }
            }
            // Widgets : l'adresse va à la fenêtre déjà ouverte (jamais une deuxième fenêtre)
            .handlesExternalEvents(preferring: ["*"], allowing: ["*"])
            #if os(iOS)
            .onOpenURL { WidgetLink.shared.handle(url: $0) }
            #endif
        }
        #if os(macOS)
        .windowStyle(.hiddenTitleBar)
        .defaultSize(width: 1280, height: 860)
        .commands {
            // Une seule fenêtre : Plume gère ses onglets lui-même.
            CommandGroup(replacing: .newItem) {}
        }
        #endif
    }
}

#if os(macOS)
final class MacAppDelegate: NSObject, NSApplicationDelegate {
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    /// Toucher dans un widget (app ouverte ou fermée) : c'est ici que le Mac donne l'adresse. La traiter ici empêche
    /// SwiftUI d'ouvrir une deuxième fenêtre ; on ramène simplement la fenêtre de Plume devant.
    func application(_ application: NSApplication, open urls: [URL]) {
        var ours = false
        for url in urls where WidgetLink.shared.handle(url: url) { ours = true }
        guard ours else { return }
        NSApp.activate(ignoringOtherApps: true)
        if let w = NSApp.windows.first(where: { $0.canBecomeMain }) {
            if w.isMiniaturized { w.deminiaturize(nil) }
            w.makeKeyAndOrderFront(nil)
        }
    }
}
#endif
