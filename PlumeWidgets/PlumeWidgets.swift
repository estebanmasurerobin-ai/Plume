import AppIntents
import SwiftUI
import WidgetKit

/// Les widgets de Plume (iPhone, iPad, Mac).
///  - « Récents » : les derniers fichiers ouverts, toutes sections ou une seule ; ▲ ▼ pour passer aux suivants.
///  - « Plume » : les quatre sections ; un toucher ouvre la section, « + » crée un nouveau fichier.
///  - « Nouveau » : un seul geste pour un nouveau carnet (Page, Infini, Tableau), document, code ou PDF.
/// Un widget ne défile pas au doigt (Apple ne permet que des boutons et des liens) : d'où les flèches.
@main
struct PlumeWidgetBundle: WidgetBundle {
    var body: some Widget {
        RecentsWidget()
        ActionsWidget()
        NewWidget()
    }
}

// MARK: - Réglages des widgets (appui long › Modifier le widget)

enum SectionFilter: String, AppEnum {
    case tout, pdf, docs, code, carnets

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Section"
    static let caseDisplayRepresentations: [SectionFilter: DisplayRepresentation] = [
        .tout: "Toutes", .pdf: "PDF", .docs: "Documents", .code: "Code", .carnets: "Carnets",
    ]

    var section: PlumeSection? { PlumeSection(rawValue: rawValue) }
}

struct RecentsConfig: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Fichiers récents"
    static let description = IntentDescription("Les derniers fichiers ouverts dans Plume.")

    @Parameter(title: "Section", default: .tout)
    var section: SectionFilter
}

enum NewChoice: String, AppEnum {
    case carnet, infini, tableau, document, code, pdf

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Créer"
    static let caseDisplayRepresentations: [NewChoice: DisplayRepresentation] = [
        .carnet: "Carnet Page", .infini: "Carnet Infini", .tableau: "Carnet Tableau",
        .document: "Document", .code: "Fichier de code", .pdf: "PDF",
    ]

    var action: PlumeAction {
        switch self {
        case .carnet: .new(section: .carnets, mode: "pages")
        case .infini: .new(section: .carnets, mode: "infini")
        case .tableau: .new(section: .carnets, mode: "board")
        case .document: .new(section: .docs, mode: nil)
        case .code: .new(section: .code, mode: nil)
        case .pdf: .new(section: .pdf, mode: nil)
        }
    }

    var section: PlumeSection {
        switch self {
        case .carnet, .infini, .tableau: .carnets
        case .document: .docs
        case .code: .code
        case .pdf: .pdf
        }
    }

    var label: String {
        switch self {
        case .carnet: "Carnet Page"
        case .infini: "Carnet Infini"
        case .tableau: "Carnet Tableau"
        case .document: "Nouveau document"
        case .code: "Nouveau code"
        case .pdf: "Nouveau PDF"
        }
    }

    var symbol: String {
        switch self {
        case .tableau: "rectangle.on.rectangle.angled"
        case .infini: "scroll"
        default: section.symbol
        }
    }
}

struct NewConfig: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Nouveau"
    static let description = IntentDescription("Crée un fichier dans Plume en un toucher.")

    @Parameter(title: "Créer", default: .carnet)
    var choice: NewChoice
}

// MARK: - Flèches ▲ ▼ du widget « Récents »

/// Où en est chaque widget « Récents » dans la liste (par section et par taille).
enum RecentsPager {
    private static var defaults: UserDefaults { PlumeShared.groupID.flatMap { UserDefaults(suiteName: $0) } ?? .standard }
    static func key(_ filter: String, _ family: String) -> String { "widget-page-\(filter)-\(family)" }
    static func start(_ filter: String, _ family: String) -> Int { defaults.integer(forKey: key(filter, family)) }
    static func set(_ filter: String, _ family: String, _ v: Int) { defaults.set(max(0, v), forKey: key(filter, family)) }
}

struct RecentsPageIntent: AppIntent {
    static let title: LocalizedStringResource = "Faire défiler les fichiers récents"
    static let isDiscoverable = false

    @Parameter(title: "Section") var filter: String
    @Parameter(title: "Taille") var family: String
    @Parameter(title: "Pas") var step: Int
    @Parameter(title: "Nombre") var total: Int

    init() {}
    init(filter: String, family: String, step: Int, total: Int) {
        self.filter = filter
        self.family = family
        self.step = step
        self.total = total
    }

    func perform() async throws -> some IntentResult {
        let cur = RecentsPager.start(filter, family)
        var next = cur + step
        // au bout de la liste, on repart du début (et inversement)
        if next >= total { next = 0 } else if next < 0 { next = max(0, ((total - 1) / abs(step)) * abs(step)) }
        RecentsPager.set(filter, family, next)
        return .result()
    }
}

// MARK: - Widget « Récents »

struct RecentsEntry: TimelineEntry {
    let date: Date
    let files: [PlumeFile]     // la page affichée
    let start: Int
    let total: Int
    let filter: SectionFilter
    let familyKey: String
    let perPage: Int
}

struct RecentsProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> RecentsEntry { Self.sample(context.family) }

    func snapshot(for configuration: RecentsConfig, in context: Context) async -> RecentsEntry {
        let e = Self.entry(configuration, context.family)
        return e.total == 0 && context.isPreview ? Self.sample(context.family) : e
    }

    func timeline(for configuration: RecentsConfig, in context: Context) async -> Timeline<RecentsEntry> {
        // l'app redemande un dessin dès que la liste change ; la demi-heure ne sert qu'aux dates (« Hier »…)
        Timeline(entries: [Self.entry(configuration, context.family)], policy: .after(Date().addingTimeInterval(1800)))
    }

    static func perPage(_ f: WidgetFamily) -> Int {
        switch f {
        case .systemSmall: 1
        case .systemMedium: 3
        case .systemLarge: 6
        case .systemExtraLarge: 6
        default: 1
        }
    }

    static func entry(_ c: RecentsConfig, _ family: WidgetFamily) -> RecentsEntry {
        let all = PlumeShared.load().files.filter { c.section.section == nil || $0.kind == c.section.rawValue }
        let n = perPage(family), fk = "\(family)"
        var start = RecentsPager.start(c.section.rawValue, fk)
        if start >= all.count { start = 0 }
        let page = Array(all.dropFirst(start).prefix(n))
        return RecentsEntry(date: Date(), files: page, start: start, total: all.count, filter: c.section, familyKey: fk, perPage: n)
    }

    static func sample(_ family: WidgetFamily) -> RecentsEntry {
        let now = Date().timeIntervalSince1970 * 1000
        let files = [
            PlumeFile(id: "1", kind: "carnets", name: "Physique — chapitre 4", t: now - 6e5, folder: "MPSI"),
            PlumeFile(id: "2", kind: "docs", name: "Dissertation", t: now - 4e6, folder: nil),
            PlumeFile(id: "3", kind: "pdf", name: "Sujet Mines 2025", t: now - 9e7, folder: "Concours"),
            PlumeFile(id: "4", kind: "code", name: "tri_fusion.py", t: now - 2e8, folder: nil),
            PlumeFile(id: "5", kind: "carnets", name: "Maths — séries", t: now - 3e8, folder: "MPSI"),
            PlumeFile(id: "6", kind: "docs", name: "Fiche de lecture", t: now - 5e8, folder: nil),
        ]
        let n = perPage(family)
        return RecentsEntry(date: Date(), files: Array(files.prefix(n)), start: 0, total: 12, filter: .tout, familyKey: "\(family)", perPage: n)
    }
}

struct RecentsWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: PlumeShared.recentsKind, intent: RecentsConfig.self, provider: RecentsProvider()) { entry in
            RecentsView(entry: entry)
        }
        .configurationDisplayName("Récents")
        .description("Tes derniers fichiers. Touche-en un pour l'ouvrir, les flèches montrent les suivants.")
        .supportedFamilies(Self.families)
    }

    static var families: [WidgetFamily] {
        #if os(iOS)
        [.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge, .accessoryRectangular]
        #else
        [.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge]
        #endif
    }
}

struct RecentsView: View {
    let entry: RecentsEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        Group {
            switch family {
            case .systemSmall: small
            #if os(iOS)
            case .accessoryRectangular: rectangular
            #endif
            default: list
            }
        }
        .containerBackground(.fill.tertiary, for: .widget)
    }

    private var title: String {
        entry.filter == .tout ? "Récents" : entry.filter.section?.title ?? "Récents"
    }

    private var emptyAction: PlumeAction { .library(section: entry.filter.section ?? .docs) }

    // ▲ ▼ et « 4–6 sur 12 »
    @ViewBuilder private var arrows: some View {
        if entry.total > entry.perPage {
            HStack(spacing: 6) {
                if family != .systemSmall {
                    Text(range).font(.caption2).foregroundStyle(.secondary).monospacedDigit()
                }
                arrow("chevron.up", step: -entry.perPage)
                arrow("chevron.down", step: entry.perPage)
            }
        }
    }

    private var range: String {
        let a = entry.start + 1, b = min(entry.total, entry.start + entry.perPage)
        return a == b ? "\(a) sur \(entry.total)" : "\(a)–\(b) sur \(entry.total)"
    }

    private func arrow(_ symbol: String, step: Int) -> some View {
        Button(intent: RecentsPageIntent(filter: entry.filter.rawValue, family: entry.familyKey, step: step, total: entry.total)) {
            Image(systemName: family == .systemSmall ? (step < 0 ? "chevron.left" : "chevron.right") : symbol)
                .font(.system(size: 13, weight: .semibold))
                .frame(width: 30, height: 26)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .background(.fill.secondary, in: Capsule())
    }

    private var header: some View {
        HStack(alignment: .center) {
            Label {
                Text(title).font(.headline)
            } icon: {
                Image(systemName: "clock.arrow.circlepath").foregroundStyle(entry.filter.section?.color ?? .orange)
                    .widgetAccentable()
            }
            Spacer(minLength: 4)
            arrows
        }
    }

    private var list: some View {
        VStack(alignment: .leading, spacing: 0) {
            header.padding(.bottom, 8)
            if entry.files.isEmpty {
                Spacer()
                Link(destination: emptyAction.url) { empty }
                Spacer()
            } else {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(entry.files.enumerated()), id: \.element.id) { i, f in
                        if i > 0 { Divider().padding(.leading, 40) }
                        Link(destination: PlumeAction.open(section: f.section, id: f.id).url) {
                            FileRow(file: f).padding(.vertical, family == .systemMedium ? 3 : 5)
                        }
                    }
                }
                .invalidatableContent()
                Spacer(minLength: 0)
            }
        }
    }

    private var small: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(title).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                Spacer(minLength: 0)
                if entry.total > 1 { Text("\(entry.start + 1)/\(entry.total)").font(.caption2).foregroundStyle(.secondary).monospacedDigit() }
            }
            if let f = entry.files.first {
                Group {
                    FileIcon(section: f.section, size: 36)
                    Text(f.name).font(.subheadline.weight(.semibold)).noDots()
                    Text(FileRow.when(f.date)).font(.caption2).foregroundStyle(.secondary).noDots()
                }
                .invalidatableContent()
                Spacer(minLength: 0)
                if entry.total > 1 { HStack { arrow("", step: -1); Spacer(); arrow("", step: 1) } }
            } else {
                Spacer(minLength: 0)
                empty
                Spacer(minLength: 0)
            }
        }
        .widgetURL(entry.files.first.map { PlumeAction.open(section: $0.section, id: $0.id).url } ?? emptyAction.url)
    }

    #if os(iOS)
    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            Label("Plume", systemImage: "clock.arrow.circlepath").font(.caption2.weight(.semibold)).widgetAccentable()
            if let f = entry.files.first {
                Text(f.name).font(.headline).noDots()
                Text(FileRow.when(f.date)).font(.caption2).noDots()
            } else {
                Text("Aucun fichier récent").font(.caption)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(entry.files.first.map { PlumeAction.open(section: $0.section, id: $0.id).url } ?? emptyAction.url)
    }
    #endif

    private var empty: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Aucun fichier pour l'instant").font(.subheadline.weight(.semibold))
            Text("Ouvre Plume : tes derniers fichiers apparaîtront ici.").font(.caption).foregroundStyle(.secondary).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct FileIcon: View {
    let section: PlumeSection
    var size: CGFloat = 28

    var body: some View {
        Image(systemName: section.symbol)
            .font(.system(size: size * 0.46, weight: .semibold))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(section.color.gradient, in: RoundedRectangle(cornerRadius: size * 0.28, style: .continuous))
            .widgetAccentable()
    }
}

struct FileRow: View {
    let file: PlumeFile

    var body: some View {
        HStack(spacing: 10) {
            FileIcon(section: file.section)
            VStack(alignment: .leading, spacing: 1) {
                Text(file.name).font(.subheadline.weight(.medium)).noDots()
                Text(subtitle).font(.caption2).foregroundStyle(.secondary).noDots()
            }
            Spacer(minLength: 0)
        }
        .contentShape(Rectangle())
    }

    /// la date d'abord, puis les détails (comme dans la bibliothèque)
    private var subtitle: String {
        var s = Self.when(file.date) + " · " + file.section.title
        if let f = file.folder, !f.isEmpty { s += " · " + f }
        return s
    }

    static func when(_ d: Date) -> String {
        let fr = Locale(identifier: "fr_FR"), cal = Calendar.current
        let hm = d.formatted(.dateTime.hour().minute().locale(fr))
        if cal.isDateInToday(d) { return "Aujourd'hui, " + hm }
        if cal.isDateInYesterday(d) { return "Hier, " + hm }
        if cal.isDate(d, equalTo: Date(), toGranularity: .year) {
            return d.formatted(.dateTime.day().month(.abbreviated).locale(fr))
        }
        return d.formatted(.dateTime.day().month(.abbreviated).year().locale(fr))
    }
}

/// Jamais de « … » : un nom trop long est coupé au bord, en fondu (comme dans Plume)
extension View {
    func noDots() -> some View {
        fixedSize(horizontal: true, vertical: false)
            .frame(maxWidth: .infinity, alignment: .leading)
            .clipped()
            .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .black, location: 0.82),
                                         .init(color: .clear, location: 1)], startPoint: .leading, endPoint: .trailing))
    }
}

// MARK: - Widget « Plume » (les quatre sections)

struct ActionsEntry: TimelineEntry {
    let date: Date
    let latest: [PlumeSection: PlumeFile]
}

struct ActionsProvider: TimelineProvider {
    func placeholder(in context: Context) -> ActionsEntry { ActionsEntry(date: Date(), latest: [:]) }
    func getSnapshot(in context: Context, completion: @escaping (ActionsEntry) -> Void) { completion(Self.entry()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ActionsEntry>) -> Void) {
        completion(Timeline(entries: [Self.entry()], policy: .after(Date().addingTimeInterval(1800))))
    }

    static func entry() -> ActionsEntry {
        var latest: [PlumeSection: PlumeFile] = [:]
        for f in PlumeShared.load().files where latest[f.section] == nil { latest[f.section] = f }
        return ActionsEntry(date: Date(), latest: latest)
    }
}

struct ActionsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: PlumeShared.actionsKind, provider: ActionsProvider()) { entry in
            ActionsView(entry: entry)
        }
        .configurationDisplayName("Plume")
        .description("Les quatre sections : touche-en une pour l'ouvrir, « + » pour créer un fichier.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}

struct ActionsView: View {
    let entry: ActionsEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        Group {
            if family == .systemLarge { large } else { medium }
        }
        .containerBackground(.fill.tertiary, for: .widget)
    }

    // 4 colonnes : la section en haut, « + » dessous
    private var medium: some View {
        HStack(spacing: 8) {
            ForEach(PlumeSection.allCases, id: \.self) { s in
                VStack(spacing: 6) {
                    Link(destination: PlumeAction.library(section: s).url) {
                        VStack(spacing: 6) {
                            FileIcon(section: s, size: 40)
                            Text(s.title).font(.caption.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.6)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .contentShape(Rectangle())
                    }
                    Link(destination: PlumeAction.new(section: s, mode: nil).url) {
                        Label("Nouveau", systemImage: "plus")
                            .labelStyle(.iconOnly)
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(s.color)
                            .frame(maxWidth: .infinity, minHeight: 30)
                            .background(s.color.opacity(0.16), in: Capsule())
                            .widgetAccentable()
                    }
                }
            }
        }
    }

    // 2 × 2 : chaque section avec son dernier fichier et « + Nouveau »
    private var large: some View {
        Grid(horizontalSpacing: 10, verticalSpacing: 10) {
            GridRow { tile(.pdf); tile(.docs) }
            GridRow { tile(.code); tile(.carnets) }
        }
    }

    private func tile(_ s: PlumeSection) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Link(destination: PlumeAction.library(section: s).url) {
                HStack(spacing: 8) {
                    FileIcon(section: s, size: 32)
                    Text(s.title).font(.headline).lineLimit(1).minimumScaleFactor(0.6)
                    Spacer(minLength: 0)
                }
                .contentShape(Rectangle())
            }
            if let f = entry.latest[s] {
                Link(destination: PlumeAction.open(section: s, id: f.id).url) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(f.name).font(.subheadline).noDots()
                        Text(FileRow.when(f.date)).font(.caption2).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                }
                .invalidatableContent()
            } else {
                Text("Aucun fichier").font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer(minLength: 0)
            Link(destination: PlumeAction.new(section: s, mode: nil).url) {
                Label("Nouveau", systemImage: "plus")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(s.color)
                    .frame(maxWidth: .infinity, minHeight: 28)
                    .background(s.color.opacity(0.16), in: Capsule())
                    .widgetAccentable()
            }
        }
        .padding(10)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(.fill.quaternary, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

// MARK: - Widget « Nouveau »

struct NewEntry: TimelineEntry {
    let date: Date
    let choice: NewChoice
}

struct NewProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> NewEntry { NewEntry(date: Date(), choice: .carnet) }
    func snapshot(for configuration: NewConfig, in context: Context) async -> NewEntry { NewEntry(date: Date(), choice: configuration.choice) }
    func timeline(for configuration: NewConfig, in context: Context) async -> Timeline<NewEntry> {
        Timeline(entries: [NewEntry(date: Date(), choice: configuration.choice)], policy: .never)
    }
}

struct NewWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: PlumeShared.newKind, intent: NewConfig.self, provider: NewProvider()) { entry in
            NewView(entry: entry)
        }
        .configurationDisplayName("Nouveau")
        .description("Un nouveau carnet, document, code ou PDF en un toucher. Choisis lequel en modifiant le widget.")
        .supportedFamilies(Self.families)
    }

    static var families: [WidgetFamily] {
        #if os(iOS)
        [.systemSmall, .accessoryCircular]
        #else
        [.systemSmall]
        #endif
    }
}

struct NewView: View {
    let entry: NewEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        Group {
            #if os(iOS)
            if family == .accessoryCircular { circular } else { small }
            #else
            small
            #endif
        }
        .widgetURL(entry.choice.action.url)
        .containerBackground(.fill.tertiary, for: .widget)
    }

    private var small: some View {
        let c = entry.choice.section.color
        return VStack(alignment: .leading, spacing: 0) {
            ZStack(alignment: .bottomTrailing) {
                Image(systemName: entry.choice.symbol)
                    .font(.system(size: 26, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 58, height: 58)
                    .background(c.gradient, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                Image(systemName: "plus.circle.fill")
                    .font(.system(size: 22, weight: .bold))
                    .symbolRenderingMode(.palette)
                    .foregroundStyle(.white, c)
                    .offset(x: 7, y: 7)
            }
            .widgetAccentable()
            Spacer(minLength: 0)
            Text(entry.choice.label).font(.headline).lineLimit(2).minimumScaleFactor(0.7)
            Text("Plume").font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    #if os(iOS)
    private var circular: some View {
        ZStack {
            AccessoryWidgetBackground()
            Image(systemName: entry.choice.symbol).font(.system(size: 20, weight: .semibold)).widgetAccentable()
        }
    }
    #endif
}
