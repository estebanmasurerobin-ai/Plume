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
            if UserDefaults.standard.bool(forKey: "plumeGlassPreview") { GlassPreview() } else { ContentView() }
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
}
#endif
