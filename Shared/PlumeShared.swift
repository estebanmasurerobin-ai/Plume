import Foundation
import Security
import SwiftUI

/// Ce que l'app et ses widgets se partagent (fichier compilé dans les deux).
///
/// L'app écrit la liste des fichiers récents dans le conteneur partagé (« groupe d'apps ») ; les widgets la lisent.
/// Un toucher dans un widget ouvre l'app avec une adresse plumeapp://… (voir `PlumeLink`).
enum PlumeShared {
    /// Identifiant du groupe d'apps, mis dans l'Info.plist au moment de compiler (PLUME_APP_GROUP) :
    /// iPhone/iPad « group.<équipe>.fr.plume.ecriture », Mac « <équipe>.fr.plume.ecriture ».
    static var groupID: String? {
        guard let g = Bundle.main.object(forInfoDictionaryKey: "PlumeAppGroup") as? String,
              !g.isEmpty, !g.contains("$("), !g.hasPrefix("."), !g.contains("..") else { return nil }
        return g
    }

    static var container: URL? {
        groupID.flatMap { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) }
    }

    static var filesURL: URL? { container?.appendingPathComponent("widget-fichiers.json") }

    static let recentsKind = "PlumeRecents"
    static let actionsKind = "PlumeActions"
    static let newKind = "PlumeNew"

    static func load() -> PlumeSnapshot {
        let data = filesURL.flatMap { try? Data(contentsOf: $0) } ?? Keychain.read()
        guard let data, let snap = try? JSONDecoder().decode(PlumeSnapshot.self, from: data) else { return PlumeSnapshot(files: [], at: 0) }
        return snap
    }

    /// Écrit la liste pour les widgets : dans le conteneur partagé s'il existe (Mac), sinon dans le trousseau partagé
    /// de l'équipe (iPhone/iPad : un compte Apple gratuit ne peut pas créer de groupe d'apps en dehors de Xcode,
    /// alors que le trousseau « <équipe>.… » est permis d'office).
    static func save(_ data: Data) {
        if let url = filesURL { try? data.write(to: url, options: .atomic) } else { Keychain.write(data) }
    }

    /// Trousseau partagé entre l'app et ses widgets (groupe « <équipe>.fr.plume.ecriture.partage », Info.plist PlumeKeychainGroup)
    enum Keychain {
        static var group: String? {
            guard let g = Bundle.main.object(forInfoDictionaryKey: "PlumeKeychainGroup") as? String,
                  !g.isEmpty, !g.contains("$("), !g.hasPrefix(".") else { return nil }
            return g
        }

        private static func query() -> [String: Any]? {
            guard let group else { return nil }
            return [kSecClass as String: kSecClassGenericPassword,
                    kSecAttrService as String: "fr.plume.ecriture.widgets",
                    kSecAttrAccount as String: "fichiers-recents",
                    kSecAttrAccessGroup as String: group,
                    kSecUseDataProtectionKeychain as String: true]
        }

        static func read() -> Data? {
            guard var q = query() else { return nil }
            q[kSecReturnData as String] = true
            q[kSecMatchLimit as String] = kSecMatchLimitOne
            var out: CFTypeRef?
            return SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
        }

        static func write(_ data: Data) {
            guard let q = query() else { return }
            // lisible par le widget même téléphone verrouillé (après le premier déverrouillage)
            let attrs: [String: Any] = [kSecValueData as String: data,
                                        kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock]
            if SecItemUpdate(q as CFDictionary, attrs as CFDictionary) == errSecItemNotFound {
                SecItemAdd(q.merging(attrs) { $1 } as CFDictionary, nil)
            }
        }
    }
}

/// Un fichier de la bibliothèque, tel que la page le donne.
struct PlumeFile: Codable, Hashable, Identifiable {
    var id: String
    var kind: String      // pdf, docs, code, carnets
    var name: String
    var t: Double         // dernière ouverture ou modification (ms depuis 1970)
    var folder: String?   // nom du dossier, s'il y en a un

    var section: PlumeSection { PlumeSection(rawValue: kind) ?? .docs }
    var date: Date { Date(timeIntervalSince1970: t / 1000) }
}

struct PlumeSnapshot: Codable {
    var files: [PlumeFile]
    var at: Double
}

/// Les quatre sections de Plume, dans l'ordre de la barre, avec leurs couleurs.
enum PlumeSection: String, CaseIterable, Codable {
    case pdf, docs, code, carnets

    var title: String {
        switch self {
        case .pdf: "PDF"
        case .docs: "Documents"
        case .code: "Code"
        case .carnets: "Carnets"
        }
    }

    /// Nom d'un seul élément, pour « Nouveau … »
    var one: String {
        switch self {
        case .pdf: "PDF"
        case .docs: "Document"
        case .code: "Code"
        case .carnets: "Carnet"
        }
    }

    var symbol: String {
        switch self {
        case .pdf: "doc.richtext.fill"
        case .docs: "doc.text.fill"
        case .code: "chevron.left.forwardslash.chevron.right"
        case .carnets: "pencil.and.scribble"
        }
    }

    /// PDF rouge, Documents orange, Code vert, Carnets bleu clair (comme la barre des sections)
    var color: Color {
        switch self {
        case .pdf: .red
        case .docs: .orange
        case .code: .green
        case .carnets: .cyan
        }
    }
}

/// Ce qu'un toucher dans un widget demande à l'app.
enum PlumeAction: Equatable {
    case open(section: PlumeSection, id: String)
    case new(section: PlumeSection, mode: String?)   // mode du carnet : pages, infini, board
    case library(section: PlumeSection)

    static let scheme = "plumeapp"

    var url: URL {
        var c = URLComponents()
        c.scheme = Self.scheme
        switch self {
        case let .open(s, id):
            c.host = "ouvrir"
            c.queryItems = [URLQueryItem(name: "k", value: s.rawValue), URLQueryItem(name: "id", value: id)]
        case let .new(s, mode):
            c.host = "nouveau"
            c.queryItems = [URLQueryItem(name: "k", value: s.rawValue)] + (mode.map { [URLQueryItem(name: "mode", value: $0)] } ?? [])
        case let .library(s):
            c.host = "bibliotheque"
            c.queryItems = [URLQueryItem(name: "k", value: s.rawValue)]
        }
        return c.url!
    }

    init?(url: URL) {
        guard url.scheme?.lowercased() == Self.scheme,
              let c = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return nil }
        let q = Dictionary((c.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { a, _ in a })
        guard let s = PlumeSection(rawValue: q["k"] ?? "") else { return nil }
        switch c.host {
        case "ouvrir":
            guard let id = q["id"], !id.isEmpty else { return nil }
            self = .open(section: s, id: id)
        case "nouveau":
            let m = q["mode"].flatMap { ["pages", "infini", "board"].contains($0) ? $0 : nil }
            self = .new(section: s, mode: m)
        case "bibliotheque":
            self = .library(section: s)
        default:
            return nil
        }
    }

    /// Message pour la page (plume-widgets.js)
    var json: String {
        var d: [String: String]
        switch self {
        case let .open(s, id): d = ["op": "open", "k": s.rawValue, "id": id]
        case let .new(s, mode): d = ["op": "new", "k": s.rawValue]; if let mode { d["mode"] = mode }
        case let .library(s): d = ["op": "library", "k": s.rawValue]
        }
        let data = (try? JSONSerialization.data(withJSONObject: d)) ?? Data("{}".utf8)
        return String(data: data, encoding: .utf8) ?? "{}"
    }
}
