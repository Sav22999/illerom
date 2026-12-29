import SwiftUI
import WidgetKit

/// The widgets of an app: one, or more where there is more to say (WIDGET_2…, ../generate.mjs). Every app has its own: what they
/// say comes ready from the site or from the page of the app (../../../widgets/README.md), and so changes without a new version;
/// their colours, their names and what is drawn behind the words are in ../../widgets.json. How each is laid out follows from
/// what there is to show (Face.swift).
@main
struct Widgets: WidgetBundle {
    var body: some Widget {
        One<First>()
        #if WIDGET_2
        One<Second>()
        #endif
        #if WIDGET_3
        One<Third>()
        #endif
        #if WIDGET_4
        One<Fourth>()
        #endif
        #if WIDGET_5
        One<Fifth>()
        #endif
        #if WIDGET_6
        One<Sixth>()
        #endif
        #if WIDGET_7
        One<Seventh>()
        #endif
    }
}

/// The system wants a type for each.
protocol Place { static var n: Int { get } }
enum First: Place { static let n = 0 }
enum Second: Place { static let n = 1 }
enum Third: Place { static let n = 2 }
enum Fourth: Place { static let n = 3 }
enum Fifth: Place { static let n = 4 }
enum Sixth: Place { static let n = 5 }
enum Seventh: Place { static let n = 6 }

struct One<P: Place>: Widget {
    private let kind = Kind.all[P.n]
    private var sizes: [WidgetFamily] {
        #if targetEnvironment(macCatalyst)
        [.systemSmall, .systemMedium, .systemLarge]
        #else
        [.systemSmall, .systemMedium, .systemLarge, .accessoryInline] + (kind.shortcuts ? [] : [.accessoryRectangular]) + (kind.round ? [.accessoryCircular] : [])
        #endif
    }
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind.id.isEmpty ? "main" : kind.id, provider: Source(kind: kind)) { Entry(moment: $0, kind: kind) }
            .configurationDisplayName(Text(LocalizedStringKey(kind.key("Widget name"))))
            .description(Text(LocalizedStringKey(kind.key("Widget description"))))
            .supportedFamilies(sizes)
    }
}

private struct Entry: View {
    let moment: Moment, kind: Kind
    @Environment(\.widgetFamily) private var size
    var body: some View {
        Face(frame: moment.frame, picture: moment.picture, size: size, kind: kind)
            .widgetURL(Site.page(moment.frame.go))
            .containerBackground(for: .widget) { Paper() }
    }
}

struct Moment: TimelineEntry { let date: Date, frame: Frame, picture: Picture? }

struct Source: TimelineProvider {
    let kind: Kind
    func placeholder(in context: Context) -> Moment { Moment(date: .now, frame: .example(kind), picture: .example) }

    func getSnapshot(in context: Context, completion: @escaping (Moment) -> Void) {
        Task {
            let (moments, _) = await load()
            completion(context.isPreview && moments[0].frame.bare ? placeholder(in: context) : moments[0])
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment>) -> Void) {
        Task {
            let (moments, minutes) = await load()
            completion(Timeline(entries: moments, policy: .after(.now + Double(minutes) * 60)))
        }
    }

    /// The moments to draw, at least one, and after how many minutes to look again.
    private func load() async -> ([Moment], Int) {
        guard let session = Session.read() else { return (single("Widget first"), 24 * 60) }
        guard Site.asks else {
            guard let a = session.answer.flatMap({ try? Answer.decoder.decode(Answer.self, from: $0) }) else { return (single("Widget first"), 24 * 60) }
            return (Self.moments(a), 12 * 60) // the app says when there is something new
        }
        let kept = Kept(session, kind)
        do {
            var c = URLComponents(url: Site.start, resolvingAgainstBaseURL: false)!
            c.path = "/\(Site.slug)/api/index.php"
            c.queryItems = [URLQueryItem(name: "r", value: "widget"), URLQueryItem(name: "kind", value: kind.id), URLQueryItem(name: "tz", value: TimeZone.current.identifier)] + session.query.map { URLQueryItem(name: $0.key, value: $0.value) }
            var r = URLRequest(url: c.url!, timeoutInterval: 20)
            r.setValue(session.cookie, forHTTPHeaderField: "Cookie")
            r.setValue(session.lang, forHTTPHeaderField: "X-Lang")
            r.setValue("\(Site.agent)/iOS \(Site.version) Widget", forHTTPHeaderField: "User-Agent")
            let (data, answer) = try await Self.net.data(for: r, delegate: Stay())
            switch (answer as? HTTPURLResponse)?.statusCode ?? 0 {
            case 200:
                let a = try Answer.decoder.decode(Answer.self, from: data)
                kept.save(data)
                return (Self.moments(a), max(15, a.every ?? 120))
            case 401, 403:
                kept.save(nil)
                return (single("Widget first"), 6 * 60)
            default: throw URLError(.badServerResponse)
            }
        } catch {
            // without a connection: the last answer, which knows the coming days too
            if let data = kept.data, let a = try? Answer.decoder.decode(Answer.self, from: data) { return (Self.moments(a), 30) }
            return (single("No connection"), 15)
        }
    }

    private func single(_ s: String.LocalizationValue) -> [Moment] { [Moment(date: .now, frame: .say(String(localized: s), kind), picture: nil)] }

    /// From the one of now on.
    private static func moments(_ a: Answer) -> [Moment] {
        let now = Date.now, at = a.frames.lastIndex { $0.from <= now } ?? 0
        guard !a.frames.isEmpty else { return [Moment(date: now, frame: Frame(), picture: nil)] }
        return a.frames[at...].enumerated().map { Moment(date: $0.offset == 0 ? now : $0.element.from, frame: $0.element, picture: $0.element.picture.flatMap { a.pictures?[$0] }) }
    }

    private static let net: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.httpShouldSetCookies = false // the one of the app is given by hand, and stays as it is
        c.httpCookieAcceptPolicy = .never
        return URLSession(configuration: c)
    }()
}

/// The session goes to the site and nowhere else.
private final class Stay: NSObject, URLSessionTaskDelegate {
    func urlSession(_ s: URLSession, task: URLSessionTask, willPerformHTTPRedirection r: HTTPURLResponse, newRequest: URLRequest) async -> URLRequest? { nil }
}

/// The last answer of a widget, only for the session it was given to.
private struct Kept {
    private let who: String, kind: String
    init(_ s: Session, _ k: Kind) {
        kind = k.id
        who = s.cookie + s.lang + s.query.sorted { $0.key < $1.key }.map { $0.key + $0.value }.joined()
    }
    var data: Data? { UserDefaults.standard.integer(forKey: "who\(kind)") == mark ? UserDefaults.standard.data(forKey: "answer\(kind)") : nil }
    func save(_ d: Data?) {
        UserDefaults.standard.set(d, forKey: "answer\(kind)")
        UserDefaults.standard.set(mark, forKey: "who\(kind)")
    }
    private var mark: Int { who.utf8.reduce(5381) { ($0 &* 33) &+ Int($1) } }
}
