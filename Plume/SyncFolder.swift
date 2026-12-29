import Foundation
import WebKit
#if os(iOS)
import UIKit
import UniformTypeIdentifiers
#else
import AppKit
#endif

/// Synchro entre appareils par un dossier choisi par l'utilisateur (iCloud Drive › Plume, par exemple).
/// Marche avec un compte Apple gratuit : pas besoin de CloudKit, iCloud Drive transporte les fichiers.
///
/// La synchro de Plume (dans la page) parle à une petite « base » : un document = un fichier JSON
/// dans « <dossier choisi>/Données Plume/ ». Messages reçus de la page (plumeFS) :
///   { op: "status" }          → window.__plumeFS.folder(nom | null)
///   { op: "pick" }            → choisir le dossier, puis window.__plumeFS.folder(nom | null)
///   { op: "start" }           → premier état complet, puis les changements toutes les 4 s
///   { op: "set", id, v }      → écrit le document id (v = JSON)
///   { op: "del", id }         → supprime le document id
/// Envois vers la page : window.__plumeFS.changes([{ t: "added"|"modified"|"removed", id, d }])
@MainActor
final class SyncFolder: NSObject {
    private weak var webView: WKWebView?
    private let io = DispatchQueue(label: "plume.sync.io", qos: .utility)
    private var root: URL?            // dossier choisi (accès « security-scoped »)
    private var started = false
    private var timer: Timer?
    // Ce que la page a déjà reçu : nom de fichier → (date, taille). Lu et écrit seulement sur `io`.
    nonisolated(unsafe) private var seen: [String: (Date, Int)] = [:]
    nonisolated(unsafe) private var scanning = false
    nonisolated(unsafe) private var unsent: [String: (URL, Data)] = [:]   // écritures refusées (iCloud plein, dossier absent) : réessayées à chaque tour

    private static let bookmarkKey = "plume-sync-folder"
    private static let dataName = "Données Plume"
    #if os(iOS)
    private var pickerDelegate: PickerDelegate?
    #endif

    init(webView: WKWebView) {
        self.webView = webView
        super.init()
        root = Self.resolveBookmark()
        #if os(iOS)
        NotificationCenter.default.addObserver(self, selector: #selector(wake), name: UIApplication.didBecomeActiveNotification, object: nil)
        #else
        NotificationCenter.default.addObserver(self, selector: #selector(wake), name: NSApplication.didBecomeActiveNotification, object: nil)
        #endif
    }

    @objc private func wake() { if started { scan() } }

    private var dataDir: URL? { root?.appendingPathComponent(Self.dataName, isDirectory: true) }

    // MARK: - Messages de la page

    func handle(_ body: [String: Any]) {
        switch body["op"] as? String ?? "" {
        case "status": reportFolder()
        case "pick": pick()
        case "start": start()
        case "set":
            guard let id = body["id"] as? String, let v = body["v"] as? String else { return }
            write(id, v)
        case "del":
            guard let id = body["id"] as? String else { return }
            remove(id)
        default: break
        }
    }

    private func js(_ s: String) { webView?.evaluateJavaScript(s, completionHandler: nil) }

    private func reportFolder() {
        let name = root.map { $0.lastPathComponent }
        js("window.__plumeFS && window.__plumeFS.folder(\(name.map(PlumeBridge.jsString) ?? "null"))")
    }

    // MARK: - Choisir le dossier

    private func pick() {
        #if os(iOS)
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
        picker.allowsMultipleSelection = false
        let d = PickerDelegate { [weak self] url in self?.picked(url) }
        pickerDelegate = d
        picker.delegate = d
        guard let top = Self.topViewController() else { reportFolder(); return }
        top.present(picker, animated: true)
        #else
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.canCreateDirectories = true
        panel.allowsMultipleSelection = false
        panel.prompt = "Choisir"
        panel.message = "Choisis le même dossier sur tous tes appareils, par exemple iCloud Drive › Plume."
        if let icloud = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first?
            .deletingLastPathComponent().appendingPathComponent("Library/Mobile Documents/com~apple~CloudDocs") {
            panel.directoryURL = icloud
        }
        panel.begin { [weak self] resp in
            Task { @MainActor in self?.picked(resp == .OK ? panel.url : nil) }
        }
        #endif
    }

    private func picked(_ url: URL?) {
        guard let url else { reportFolder(); return }
        _ = url.startAccessingSecurityScopedResource()
        #if os(iOS)
        let opts: URL.BookmarkCreationOptions = []
        #else
        let opts: URL.BookmarkCreationOptions = [.withSecurityScope]
        #endif
        if let data = try? url.bookmarkData(options: opts, includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(data, forKey: Self.bookmarkKey)
        }
        root?.stopAccessingSecurityScopedResource()
        root = url
        io.async { [weak self] in self?.seen = [:] }
        reportFolder()
        if started { scan() }
    }

    private static func resolveBookmark() -> URL? {
        guard let data = UserDefaults.standard.data(forKey: bookmarkKey) else { return nil }
        var stale = false
        #if os(iOS)
        let opts: URL.BookmarkResolutionOptions = []
        #else
        let opts: URL.BookmarkResolutionOptions = [.withSecurityScope]
        #endif
        guard let url = try? URL(resolvingBookmarkData: data, options: opts, relativeTo: nil, bookmarkDataIsStale: &stale) else { return nil }
        _ = url.startAccessingSecurityScopedResource()
        #if os(iOS)
        let copts: URL.BookmarkCreationOptions = []
        #else
        let copts: URL.BookmarkCreationOptions = [.withSecurityScope]
        #endif
        if stale, let fresh = try? url.bookmarkData(options: copts, includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(fresh, forKey: bookmarkKey)
        }
        return url
    }

    #if os(iOS)
    private static func topViewController() -> UIViewController? {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first { $0.activationState == .foregroundActive }
            ?? UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        var vc = scene?.windows.first { $0.isKeyWindow }?.rootViewController ?? scene?.windows.first?.rootViewController
        while let p = vc?.presentedViewController { vc = p }
        return vc
    }
    #endif

    // MARK: - Fichiers

    /// id de document → nom de fichier sûr (lettres et chiffres gardés, le reste en %XX)
    nonisolated private static func fileName(_ id: String) -> String {
        var ok = CharacterSet.alphanumerics; ok.insert(charactersIn: "-_")
        return (id.addingPercentEncoding(withAllowedCharacters: ok) ?? id) + ".json"
    }
    nonisolated private static func docId(_ file: String) -> String? {
        guard file.hasSuffix(".json") else { return nil }
        return String(file.dropLast(5)).removingPercentEncoding
    }

    private func start() {
        started = true
        io.async { [weak self] in self?.seen = [:] }   // page rechargée : tout lui est renvoyé
        if timer == nil {
            timer = Timer.scheduledTimer(withTimeInterval: 4, repeats: true) { [weak self] _ in
                Task { @MainActor in self?.scan() }
            }
        }
        scan(initial: true)
    }

    private func write(_ id: String, _ v: String) {
        guard let dir = dataDir else { return }
        let name = Self.fileName(id), url = dir.appendingPathComponent(name), data = Data(v.utf8)
        io.async { [weak self] in
            try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            self?.put(name, url, data)
        }
    }

    /// Sur `io` seulement
    nonisolated private func put(_ name: String, _ url: URL, _ data: Data) {
        var err: NSError?, done = false
        NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &err) { u in
            done = (try? data.write(to: u, options: .atomic)) != nil
        }
        guard done else { unsent[name] = (url, data); return }
        unsent[name] = nil
        var fresh = url
        fresh.removeAllCachedResourceValues()
        if let a = try? fresh.resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey]) {
            seen[name] = (a.contentModificationDate ?? Date(), a.fileSize ?? data.count)
        }
    }

    private func remove(_ id: String) {
        guard let dir = dataDir else { return }
        let name = Self.fileName(id), url = dir.appendingPathComponent(name)
        io.async { [weak self] in
            var err: NSError?
            NSFileCoordinator().coordinate(writingItemAt: url, options: .forDeleting, error: &err) { u in
                try? FileManager.default.removeItem(at: u)
            }
            self?.seen[name] = nil
            self?.unsent[name] = nil
        }
    }

    /// Lit ce qui a changé dans le dossier (écrit par un autre appareil) et l'envoie à la page.
    private func scan(initial: Bool = false) {
        guard let dir = dataDir else {
            if initial { send([], initial: true) }
            return
        }
        io.async { [weak self] in
            guard let self, !self.scanning else { return }
            self.scanning = true
            defer { self.scanning = false }
            let fm = FileManager.default
            try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
            let keys: [URLResourceKey] = [.contentModificationDateKey, .fileSizeKey, .ubiquitousItemDownloadingStatusKey]
            // Lecture coordonnée du dossier : sur iPhone/iPad, iCloud met alors la liste à jour (nouveaux fichiers d'un autre appareil)
            var items: [URL] = []
            var derr: NSError?
            NSFileCoordinator().coordinate(readingItemAt: dir, options: [.resolvesSymbolicLink], error: &derr) { u in
                items = (try? fm.contentsOfDirectory(at: u, includingPropertiesForKeys: keys, options: [])) ?? []
            }
            if items.isEmpty { items = (try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: keys, options: [])) ?? [] }
            for (name, w) in self.unsent { self.put(name, w.0, w.1) }
            var present = Set<String>(), waiting: [String] = []   // waiting : dans le dossier, mais pas encore lisibles ici
            var changes: [[String: Any]] = []
            for url in items {
                let file = url.lastPathComponent
                // Pas encore téléchargé depuis iCloud : « .nom.json.icloud » → on demande le téléchargement
                if file.hasPrefix("."), file.hasSuffix(".icloud") {
                    let real = String(file.dropFirst().dropLast(7))
                    present.insert(real)
                    if let id = Self.docId(real) { waiting.append(id) }
                    try? fm.startDownloadingUbiquitousItem(at: dir.appendingPathComponent(real))
                    continue
                }
                guard let id = Self.docId(file) else { continue }
                present.insert(file)
                let a = try? url.resourceValues(forKeys: Set(keys))
                // Version plus récente sur iCloud (modifiée sur un autre appareil) : on la fait descendre, on la lira au prochain tour
                if let st = a?.ubiquitousItemDownloadingStatus, st != .current {
                    try? fm.startDownloadingUbiquitousItem(at: url)
                    if self.seen[file] != nil { continue }
                }
                let stamp = (a?.contentModificationDate ?? .distantPast, a?.fileSize ?? -1)
                if let old = self.seen[file], old.0 == stamp.0, old.1 == stamp.1 { continue }
                var data: Data?
                var err: NSError?
                NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &err) { u in data = try? Data(contentsOf: u) }
                guard let data, let obj = try? JSONSerialization.jsonObject(with: data) else { waiting.append(id); continue }
                self.seen[file] = stamp
                changes.append(["t": initial ? "added" : "modified", "id": id, "d": obj])
            }
            for file in self.seen.keys where !present.contains(file) {
                self.seen[file] = nil
                if let id = Self.docId(file) { changes.append(["t": "removed", "id": id]) }
            }
            if initial || !changes.isEmpty {
                let batch = changes, wait = waiting
                Task { @MainActor in
                    if initial, let d = try? JSONSerialization.data(withJSONObject: wait), let s = String(data: d, encoding: .utf8) { self.js("window.__plumeSyncWait = \(s)") }
                    self.send(batch, initial: initial)
                }
            }
        }
    }

    private func send(_ changes: [[String: Any]], initial: Bool) {
        // Par paquets d'environ 2 Mo pour ne pas bloquer la page
        var chunk: [[String: Any]] = [], size = 0
        func flush(last: Bool) {
            guard let d = try? JSONSerialization.data(withJSONObject: chunk), let s = String(data: d, encoding: .utf8) else { return }
            js("window.__plumeFS && window.__plumeFS.changes(\(s), \(initial && last ? "true" : "false"))")
            chunk = []; size = 0
        }
        for c in changes {
            chunk.append(c)
            size += (c["d"].flatMap { try? JSONSerialization.data(withJSONObject: $0) }?.count ?? 64)
            if size > 2_000_000 { flush(last: false) }
        }
        flush(last: true)
    }
}

#if os(iOS)
private final class PickerDelegate: NSObject, UIDocumentPickerDelegate {
    let done: (URL?) -> Void
    init(_ done: @escaping (URL?) -> Void) { self.done = done }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { done(urls.first) }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { done(nil) }
}
#endif
