import SwiftUI
import WidgetKit

// MARK: - what there is to show (../../../widgets/README.md)

struct Line: Decodable, Hashable {
    var title = "", sub = "", label = "", tone = "", icon = "", go = ""
    init(_ parts: [String]) { (title, sub, label, tone, icon) = (parts[0], parts[1], parts[2], parts[3], parts.count > 4 ? parts[4] : "") }
    enum Key: CodingKey { case title, sub, label, tone, icon, go }
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: Key.self), s = { (k: Key) in (try? c.decode(String.self, forKey: k)) ?? "" }
        (title, sub, label, tone, icon, go) = (s(.title), s(.sub), s(.label), s(.tone), s(.icon), s(.go))
    }
}
struct Big: Decodable, Hashable { var value: String, text: String, tone: String? }
struct Picture: Decodable, Hashable {
    var light: String, dark: String
    static let example = Picture(light: "", dark: "")
    /// An empty one is the example of the gallery, in the assets.
    func image(dark night: Bool) -> Image? {
        if light.isEmpty { return UIImage(named: "Example").map(Image.init(uiImage:)) }
        let s = night ? dark : light
        return s.firstIndex(of: ",").flatMap { Data(base64Encoded: String(s[s.index(after: $0)...])) }.flatMap(UIImage.init(data:)).map(Image.init(uiImage:))
    }
}
struct Frame: Decodable {
    var from = Date.now, title = "", note = "", tone = "", items: [Line] = [], empty = "", go = ""
    var big: Big? = nil, week: [Int]? = nil, progress: Double? = nil, picture: String? = nil
    /// Only a sentence: nobody has signed in, or nothing has been opened yet.
    var bare: Bool { big == nil && picture == nil && items.isEmpty }
    init() {}
    enum Key: CodingKey { case from, title, note, tone, big, week, progress, picture, items, empty, go }
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: Key.self), s = { (k: Key) in (try? c.decode(String.self, forKey: k)) ?? "" }
        from = try c.decode(Date.self, forKey: .from)
        (title, note, tone, empty, go) = (s(.title), s(.note), s(.tone), s(.empty), s(.go))
        big = try? c.decode(Big.self, forKey: .big)
        week = try? c.decode([Int].self, forKey: .week)
        progress = try? c.decode(Double.self, forKey: .progress)
        picture = try? c.decode(String.self, forKey: .picture)
        items = (try? c.decode([Line].self, forKey: .items)) ?? []
    }
    static func say(_ s: String, _ kind: Kind) -> Frame {
        var f = Frame()
        (f.title, f.empty) = (kind.words("Widget name"), s)
        return f
    }
    /// The gallery, for who has nothing to show yet: "title|under|label|tone|icon" for each line, "number|what it is".
    static func example(_ kind: Kind) -> Frame {
        let parts = { (s: Substring) in s.split(separator: "|", omittingEmptySubsequences: false).map(String.init) }
        var f = say("", kind)
        f.items = kind.words("Widget example").split(separator: "\n").map(parts).filter { $0.count >= 4 }.map(Line.init)
        if f.items.isEmpty { f.empty = kind.words("Widget description") } // a game: its picture and what the widget is
        let n = parts(Substring(kind.words("Widget number")))
        if n.count == 2 {
            f.big = Big(value: n[0], text: n[1], tone: "ok")
            if kind.look == "streak" { f.week = [1, 1, 1, 1, 1, 1, 1] }
            if n[0].hasSuffix("%") { f.progress = Double(n[0].dropLast()).map { $0 / 100 } }
        }
        return f
    }
}
struct Answer: Decodable {
    var every: Int?
    var frames: [Frame]
    var pictures: [String: Picture]?
    static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }()
}

// MARK: - how it looks

/// One of the widgets of the app: the first has no name of its own.
struct Kind {
    let id: String, look: String, symbol: String
    static let all = [Kind(id: "", look: Look.paper, symbol: Look.key("IlleromSymbol"))] + Look.key("IlleromMore").split(separator: " ").map {
        let p = $0.split(separator: ":", omittingEmptySubsequences: false).map(String.init)
        return Kind(id: p[0], look: p[1], symbol: p[2])
    }
    func key(_ s: String) -> String { id.isEmpty ? s : "\(s) \(id)" }
    func words(_ s: String) -> String { Bundle.main.localizedString(forKey: key(s), value: "", table: nil) }
    /// Tiles that only open something: there is no news in them.
    var shortcuts: Bool { id == "actions" }
    /// Whether there is something short enough for the round one of the Lock Screen.
    var round: Bool { id.isEmpty || shortcuts || (!words("Widget number").isEmpty && words("Widget number").count < 24) }
    /// The rows say it all, also when there is a number.
    var rows: Bool { ["agenda", "shelf", "grid", "floor"].contains(look) }
}

/// Of this app, from ../../widgets.json: how it is laid out, and the colours of the app itself, light and dark. The words are
/// always in full colours, never half transparent, and nothing is drawn behind them: ../../paint.mjs has measured that they can
/// be read.
struct Look {
    /// What is drawn behind, for all of them.
    static let paper = key("IlleromLook")
    static func key(_ k: String) -> String { Bundle.main.object(forInfoDictionaryKey: k) as? String ?? "" }
    private static let paint: [String: [Color]] = Dictionary(uniqueKeysWithValues: key("IlleromPaint").split(separator: " ").map { one in
        let p = one.split(separator: ":")
        return (String(p[0]), p[1].split(separator: "/").map { c in
            let n = Int(c.dropFirst(), radix: 16) ?? 0
            return Color(.sRGB, red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
        })
    })
    let night: Bool
    init(_ scheme: ColorScheme) { night = scheme == .dark }
    subscript(_ name: String) -> Color { Self.paint[name]?[night ? 1 : 0] ?? .primary }
    func ink(_ tone: String) -> Color { tone.isEmpty ? self["muted"] : self["\(tone)Ink"] }
}

/// Behind everything: the colours of the app, and something of it drawn only in the margins, where nothing is written.
struct Paper: View {
    static let margin: CGFloat = 16, awning: CGFloat = 14
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let look = Look(scheme)
        LinearGradient(colors: [look["top"], look["bottom"]], startPoint: .top, endPoint: .bottom).overlay {
            Canvas { g, s in
                let white = { (a: Double) in GraphicsContext.Shading.color(.white.opacity(a)) }
                switch Look.paper {
                case "agenda": // the awning of the restaurant: stripes that end round
                    let n = max(6, (s.width / 24).rounded()), w = s.width / n
                    for i in 0..<Int(n) {
                        g.fill(Path(roundedRect: CGRect(x: CGFloat(i) * w, y: -10, width: w, height: Self.awning + 10), cornerRadius: w * 0.42), with: i % 2 == 0 ? .color(look["accent"]) : white(scheme == .dark ? 0.9 : 1))
                    }
                case "countdown": // a present: a ribbon across the corner, and its bow. No word goes there (head)
                    let far: CGFloat = 50, c = CGPoint(x: s.width - far / 2, y: far / 2)
                    var band = Path()
                    band.move(to: CGPoint(x: s.width - far - 4, y: 0))
                    band.addLine(to: CGPoint(x: s.width - far + 5, y: 0))
                    band.addLine(to: CGPoint(x: s.width, y: far - 5))
                    band.addLine(to: CGPoint(x: s.width, y: far + 4))
                    band.closeSubpath()
                    g.fill(band, with: white(0.45))
                    for side in [CGFloat(-1), 1] { // the two loops, along the ribbon
                        var loop = Path()
                        loop.move(to: c)
                        loop.addCurve(to: c, control1: CGPoint(x: c.x + side * 20 + 22, y: c.y + side * 20 - 22), control2: CGPoint(x: c.x + side * 20 - 22, y: c.y + side * 20 + 22))
                        g.fill(loop, with: white(0.9))
                    }
                    g.fill(Path(ellipseIn: CGRect(x: c.x - 3.5, y: c.y - 3.5, width: 7, height: 7)), with: .color(look["accent"]))
                case "shelf": // the handle of the fridge
                    g.fill(Path(roundedRect: CGRect(x: 5, y: s.height / 2 - 22, width: 4, height: 44), cornerRadius: 2), with: .color(look["accent"].opacity(0.45)))
                case "streak": // sparks of the forge
                    for (x, y, r) in [(4.0, 0.2, 1.4), (10, 0.31, 1), (5, 0.45, 1.1), (11, 0.6, 1.4), (4, 0.74, 1), (9, 0.86, 1.6)] {
                        for side in [x, s.width - x] { g.fill(Path(ellipseIn: CGRect(x: side - r, y: s.height * (side == x ? 1 - y : y) - r, width: r * 2, height: r * 2)), with: .color(look["accent"].opacity(0.75))) }
                    }
                case "snow": // on the ground, and some flakes
                    var ground = Path()
                    ground.move(to: CGPoint(x: 0, y: s.height))
                    ground.addLine(to: CGPoint(x: 0, y: s.height - 7))
                    ground.addCurve(to: CGPoint(x: s.width, y: s.height - 9), control1: CGPoint(x: s.width * 0.3, y: s.height - 18), control2: CGPoint(x: s.width * 0.65, y: s.height + 1))
                    ground.addLine(to: CGPoint(x: s.width, y: s.height))
                    g.fill(ground, with: white(0.3))
                    for (x, y, r) in [(6.0, 0.22, 1.8), (11, 0.4, 1.2), (5, 0.58, 1.5), (10, 0.76, 1.9)] {
                        for side in [x, s.width - x] { g.fill(Path(ellipseIn: CGRect(x: side - r, y: s.height * (side == x ? y : 0.96 - y) - r, width: r * 2, height: r * 2)), with: white(0.55)) }
                    }
                case "paper": // the corner of the sheet, folded
                    let c: CGFloat = 17, x = s.width - c
                    g.fill(Path { $0.move(to: CGPoint(x: x, y: 0)); $0.addLine(to: CGPoint(x: s.width, y: 0)); $0.addLine(to: CGPoint(x: s.width, y: c)); $0.closeSubpath() }, with: .color(look["track"]))
                    g.fill(Path { $0.move(to: CGPoint(x: x, y: 0)); $0.addLine(to: CGPoint(x: x, y: c)); $0.addLine(to: CGPoint(x: s.width, y: c)); $0.closeSubpath() }, with: .color(look["accent"].opacity(0.55)))
                case "tiles": // the floor of the restaurant
                    let t: CGFloat = 6
                    for row in 0..<2 { for i in 0..<Int(s.width / t) + 1 where (i + row) % 2 == 0 {
                        g.fill(Path(CGRect(x: CGFloat(i) * t, y: s.height - CGFloat(row + 1) * t, width: t, height: t)), with: white(0.2))
                    } }
                default: break
                }
            }
        }
    }
}

struct Face: View {
    let frame: Frame, picture: Picture?, size: WidgetFamily, kind: Kind
    @Environment(\.colorScheme) private var scheme
    private var look: Look { Look(scheme) }
    private var name: Font { (size == .systemLarge ? Font.subheadline : .footnote).weight(.semibold) }
    private let under = Font.caption

    var body: some View {
        #if targetEnvironment(macCatalyst)
        home
        #else
        switch size {
        case .accessoryInline, .accessoryCircular, .accessoryRectangular: lock
        default: home
        }
        #endif
    }

    // MARK: the Home Screen, and the desktop of the Mac

    private var home: some View {
        Group {
            if let image = picture?.image(dark: scheme == .dark) { pictured(image) } else if kind.look == "countdown", let b = frame.big, let l = frame.items.first { countdown(b, l) } else if let b = frame.big, !kind.rows { numbered(b) } else if frame.items.isEmpty { listed } else if kind.look == "grid" { grid } else if kind.look == "floor" { floor } else { listed }
        }
        .padding(.top, Look.paper == "agenda" ? 8 : 0)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .foregroundStyle(look["text"])
    }

    /// The board, the grid or the picture of a game.
    @ViewBuilder private func pictured(_ image: Image) -> some View {
        let drawn = image.resizable().fullColour().aspectRatio(1, contentMode: .fit).clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous)).accessibilityHidden(true)
        switch size {
        case .systemSmall:
            VStack(spacing: 6) {
                drawn.frame(maxWidth: .infinity)
                ViewThatFits(in: .horizontal) { // what it says comes before the number, which is in the picture too
                    if let b = frame.big {
                        HStack(spacing: 6) {
                            Text(frame.title).lineLimit(1)
                            Spacer(minLength: 0)
                            Text(b.value).foregroundStyle(look["accentInk"]).lineLimit(1)
                        }
                    }
                    Text(frame.title).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
                    Text(frame.title).lineLimit(1).minimumScaleFactor(0.8).frame(maxWidth: .infinity, alignment: .leading)
                }.font(.footnote.weight(.bold))
            }.padding(-4)
        case .systemMedium:
            HStack(spacing: 14) {
                drawn.padding(-4)
                fitting(3) { n in
                    if let b = frame.big { beside(b) }
                    if frame.items.isEmpty { nothing } else { lines(frame.items, n) }
                }
            }
        default:
            let l = frame.big == nil ? frame.items.first : nil
            fitting(4) { n in
                HStack(spacing: 16) {
                    drawn.frame(maxWidth: 180)
                    VStack(alignment: .leading, spacing: 12) {
                        if let b = frame.big { number(b, 44) }
                        if let l { // without a number, the first row takes its place
                            Link(destination: Site.page(l.go.isEmpty ? frame.go : l.go)) {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(l.title).font(.headline).foregroundStyle(look["text"]).lineLimit(3)
                                    if !l.sub.isEmpty { Text(l.sub).font(.footnote).foregroundStyle(look["muted"]).lineLimit(3) }
                                    if !l.label.isEmpty { Text(l.label).font(.subheadline.weight(.bold)).foregroundStyle(look[l.tone.isEmpty ? "accentInk" : "\(l.tone)Ink"]).lineLimit(2) }
                                }.multilineTextAlignment(.leading)
                            }.accessibilityElement(children: .combine)
                        } else if frame.big == nil { nothing }
                        if let w = frame.week { Week(days: w, dot: 14) }
                    }.frame(maxWidth: .infinity, alignment: .leading)
                }
                if !frame.items.isEmpty { lines(Array(frame.items.dropFirst(l == nil ? 0 : 1)), n) }
            }
        }
    }

    /// The days left on a present, what it is for beside it, then what comes after.
    @ViewBuilder private func countdown(_ b: Big, _ l: Line) -> some View {
        let rest = Array(frame.items.dropFirst())
        switch size {
        case .systemSmall:
            fitting(2) { n in
                days(b, n > 1 ? 44 : 36)
                Text(l.title).font(.subheadline.weight(.semibold)).lineLimit(n > 1 ? 2 : 1).minimumScaleFactor(0.85).privacySensitive()
            }
        case .systemMedium:
            fitting(2) { n in
                first(b, l, 40)
                lines(rest, n)
            }
        default:
            fitting(5) { n in
                first(b, l, 58)
                lines(rest, n)
            }
        }
    }

    private func first(_ b: Big, _ l: Line, _ height: CGFloat) -> some View {
        Link(destination: Site.page(l.go.isEmpty ? frame.go : l.go)) {
            HStack(spacing: 12) {
                days(b, height)
                VStack(alignment: .leading, spacing: 1) {
                    Text(l.title).font(.headline).foregroundStyle(look["text"]).lineLimit(2)
                    if !l.sub.isEmpty { Text(l.sub).font(.footnote).foregroundStyle(look["muted"]).lineLimit(1) }
                }
                Spacer(minLength: 0)
            }
        }.privacySensitive().accessibilityElement(children: .combine)
    }

    private func days(_ b: Big, _ height: CGFloat) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(b.value).font(.system(size: height, weight: .bold, design: .rounded)).foregroundStyle(look["accentInk"]).lineLimit(1).widgetAccentable()
            Text(b.text).font(.subheadline.weight(.semibold)).foregroundStyle(look["accentInk"]).lineLimit(1)
        }.layoutPriority(1).accessibilityElement(children: .combine)
    }

    @ViewBuilder private func numbered(_ b: Big) -> some View {
        switch size {
        case .systemSmall:
            fitting(3) { n in
                if let p = frame.progress {
                    Ring(part: p, value: b.value, width: 9).frame(width: n > 1 ? 74 : 62, height: n > 1 ? 74 : 62)
                    caption(b.text)
                } else {
                    number(b, 40)
                    if let w = frame.week, n > 1 { Week(days: w, dot: 11) }
                    if n > 2, frame.week == nil, let l = frame.items.first { short(l) }
                }
            }
        case .systemMedium:
            fitting(3) { n in
                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 6) {
                        if let p = frame.progress {
                            Ring(part: p, value: b.value, width: 8).frame(width: 62, height: 62)
                            caption(b.text)
                        } else {
                            number(b, 36)
                            if let w = frame.week { Week(days: w, dot: 11) }
                        }
                    }.frame(width: b.value.count > 6 ? 132 : 108, alignment: .leading)
                    VStack(alignment: .leading, spacing: n > 2 ? 3 : 7) { if frame.items.isEmpty { nothing } else { lines(frame.items, n) } }.frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        default:
            fitting(5) { n in
                if let p = frame.progress {
                    HStack(spacing: 16) {
                        Ring(part: p, value: b.value, width: 11).frame(width: 96, height: 96)
                        Text(b.text).font(.headline).lineLimit(3)
                    }
                } else {
                    HStack(alignment: .center, spacing: 18) {
                        number(b, 52)
                        if let w = frame.week { Week(days: w, dot: 16) }
                    }
                }
                if frame.items.isEmpty { nothing } else { lines(frame.items, n) }
            }
        }
    }

    private var listed: some View {
        fitting(size == .systemLarge ? 6 : 3) { n in
            if frame.items.isEmpty { nothing } else if size == .systemSmall { ForEach(frame.items.prefix(n), id: \.self, content: short) } else { lines(frame.items, n) }
        }
    }

    /// As many rows as there is room for: the smallest iPhones and the largest texts have fewer.
    private func fitting(_ rows: Int, @ViewBuilder _ inside: @escaping (Int) -> some View) -> some View {
        ViewThatFits(in: .vertical) {
            ForEach((2...rows * 2 + 1).reversed(), id: \.self) { k in // each number of rows first at ease, then closer
                VStack(alignment: .leading, spacing: (size == .systemLarge ? 10 : 7) / (k % 2 == 1 ? 1 : 2)) {
                    head
                    inside(k / 2)
                }
            }
        }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var head: some View {
        HStack(spacing: 6) {
            Image("Logo").resizable().fullColour().frame(width: 20, height: 20).clipShape(RoundedRectangle(cornerRadius: 5, style: .continuous)).accessibilityHidden(true)
            Text(frame.title).font(.footnote.weight(.bold)).foregroundStyle(look["accentInk"]).lineLimit(1).minimumScaleFactor(0.8).layoutPriority(1)
            Spacer(minLength: Look.paper == "countdown" ? 26 : 0)
            if size != .systemSmall, !frame.note.isEmpty, size == .systemLarge || picture == nil { Text(frame.note).font(under.weight(.semibold)).foregroundStyle(look.ink(frame.tone)).lineLimit(1) }
        }
    }

    // MARK: tiles

    private func icon(_ l: Line?) -> some View {
        Group { if let l, !l.icon.isEmpty, UIImage(named: "Icon-\(l.icon)") != nil { Image("Icon-\(l.icon)").resizable() } else { Image(systemName: kind.symbol).resizable() } }.aspectRatio(contentMode: .fit).accessibilityHidden(true)
    }

    /// Rows of tiles, all as big as there is room for. The smallest widget opens one thing only, so it shows one, or a list.
    private func tiles(_ all: [Line], _ columns: Int, _ rows: Int, @ViewBuilder _ tile: @escaping (Line) -> some View) -> some View {
        let shown = Array(all.prefix(columns * rows)), gap: CGFloat = size == .systemLarge ? 8 : 6
        return VStack(spacing: gap) {
            ForEach(Array(stride(from: 0, to: shown.count, by: columns)), id: \.self) { at in
                HStack(spacing: gap) {
                    ForEach(0..<columns, id: \.self) { i in
                        if at + i < shown.count {
                            let l = shown[at + i]
                            Link(destination: Site.page(l.go.isEmpty ? frame.go : l.go)) { tile(l).frame(maxWidth: .infinity, maxHeight: .infinity) }.privacySensitive(!kind.shortcuts).accessibilityElement(children: .combine)
                        } else { Color.clear }
                    }
                }.frame(maxHeight: 74)
            }
        }
    }

    @ViewBuilder private var grid: some View {
        let shape = RoundedRectangle(cornerRadius: 12, style: .continuous), soft = { (l: Line) in look[l.tone.isEmpty ? "accentSoft" : "\(l.tone)Soft"] }
        if !frame.items.contains(where: { !$0.sub.isEmpty }) { // where to go
            if size == .systemSmall {
                VStack(alignment: .leading, spacing: 8) {
                    head
                    VStack(spacing: 6) {
                        icon(frame.items.first).frame(maxHeight: 44)
                        Text(frame.items[0].title).font(.subheadline.weight(.bold)).lineLimit(1).minimumScaleFactor(0.8)
                    }.foregroundStyle(look["accentInk"]).padding(8).frame(maxWidth: .infinity, maxHeight: .infinity).background(soft(frame.items[0]), in: shape)
                }
            } else {
                VStack(alignment: .leading, spacing: 10) {
                    if size == .systemLarge { head }
                    tiles(frame.items, size == .systemLarge ? 2 : 3, size == .systemLarge ? 4 : 2) { l in
                        VStack(spacing: 4) {
                            icon(l).frame(width: 24, height: 24)
                            Text(l.title).font(.caption.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
                        }.foregroundStyle(look["accentInk"]).padding(4).frame(maxWidth: .infinity, maxHeight: .infinity).background(soft(l), in: shape)
                    }
                }.frame(maxHeight: .infinity, alignment: .top)
            }
        } else if size == .systemSmall {
            fitting(3) { n in
                ForEach(frame.items.prefix(n), id: \.self) { l in
                    HStack(spacing: 7) {
                        icon(l).foregroundStyle(look[l.tone.isEmpty ? "accentInk" : "\(l.tone)Ink"]).frame(width: 20, height: 20)
                        named(l)
                    }.privacySensitive().accessibilityElement(children: .combine)
                }
            }
        } else {
            VStack(alignment: .leading, spacing: size == .systemLarge ? 10 : 7) {
                head
                tiles(frame.items, 2, size == .systemLarge ? 5 : 2) { l in
                    HStack(spacing: 8) {
                        icon(l).foregroundStyle(look[l.tone.isEmpty ? "accentInk" : "\(l.tone)Ink"]).frame(width: 24, height: 24)
                        named(l, l.tone.isEmpty ? "accentInk" : "\(l.tone)Ink")
                        Spacer(minLength: 0)
                    }.padding(.horizontal, 9).frame(maxWidth: .infinity, maxHeight: .infinity).background(soft(l), in: shape)
                }
            }.frame(maxHeight: .infinity, alignment: .top)
        }
    }

    /// What there is to say of it, or how much is in it.
    private func named(_ l: Line, _ ink: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(l.title).font(.footnote.weight(.semibold)).foregroundStyle(look[ink == nil ? "text" : ink!]).lineLimit(1)
            Text(l.label.isEmpty ? l.sub : l.label).font(under.weight(l.label.isEmpty ? .regular : .semibold)).foregroundStyle(ink.map { look[$0] } ?? look.ink(l.label.isEmpty ? "" : l.tone)).lineLimit(1).minimumScaleFactor(0.85)
        }
    }

    /// The tables of a restaurant, each in the colour of what it needs, and with its word: the free ones are only outlined.
    private var floor: some View {
        VStack(alignment: .leading, spacing: size == .systemLarge ? 10 : 7) {
            head
            tiles(frame.items, size == .systemSmall ? 3 : 5, size == .systemLarge ? 5 : 2) { l in
                VStack(spacing: 0) {
                    Text(l.title).font(.subheadline.weight(.bold)).lineLimit(1).minimumScaleFactor(0.7)
                    Text(l.sub).font(.system(size: 10.5, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.75)
                }.foregroundStyle(look[l.tone.isEmpty ? "muted" : "\(l.tone)Ink"]).padding(.horizontal, 2).frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background { RoundedRectangle(cornerRadius: 10, style: .continuous).fill(l.tone.isEmpty ? .clear : look["\(l.tone)Soft"]).strokeBorder(look[l.tone.isEmpty ? "bar" : l.tone], lineWidth: l.tone.isEmpty || l.tone == "accent" ? 1 : 1.5) }
            }
        }.frame(maxHeight: .infinity, alignment: .top)
    }

    // MARK: rows

    private func lines(_ all: [Line], _ n: Int) -> some View {
        ForEach(all.prefix(n), id: \.self) { l in
            Link(destination: Site.page(l.go.isEmpty ? frame.go : l.go)) {
                HStack(spacing: 8) {
                    switch kind.look {
                    case "agenda": // the hour on the left, as in the book of a restaurant
                        Text(l.label).font(name.monospacedDigit()).foregroundStyle(look[l.tone.isEmpty ? "accentInk" : "\(l.tone)Ink"]).frame(minWidth: 42, alignment: .leading).layoutPriority(1)
                        bar(l)
                        words(l)
                    case "shelf": // of the fridge, with its date on a label
                        VStack(spacing: 3) {
                            HStack(spacing: 8) {
                                if size == .systemMedium { // one line each: so there is room for three
                                    Text(l.title).font(name).foregroundStyle(look["text"]).lineLimit(1)
                                    Text(l.sub).font(under).foregroundStyle(look["muted"]).lineLimit(1)
                                } else { words(l) }
                                Spacer(minLength: 4)
                                Text(l.label).font(under.weight(.semibold)).foregroundStyle(look[l.tone.isEmpty ? "accentInk" : "\(l.tone)Ink"]).lineLimit(1)
                                    .padding(.horizontal, 8).padding(.vertical, 2).background(look[l.tone.isEmpty ? "accentSoft" : "\(l.tone)Soft"], in: Capsule()).layoutPriority(1)
                            }
                            Capsule().fill(look["track"]).frame(height: 2)
                        }
                    default:
                        bar(l)
                        if size == .systemMedium, picture != nil || (frame.big != nil && kind.look != "countdown") { // little room beside a picture or a number: when or how much goes under the name
                            VStack(alignment: .leading, spacing: 0) {
                                Text(l.title).font(name).foregroundStyle(look["text"]).lineLimit(1)
                                let s = l.label.isEmpty ? l.sub : l.label
                                if !s.isEmpty { Text(s).font(under.weight(l.label.isEmpty ? .regular : .semibold)).foregroundStyle(look.ink(l.label.isEmpty ? "" : l.tone)).lineLimit(1) }
                            }
                        } else {
                            words(l)
                            Spacer(minLength: 4)
                            Text(l.label).font(under.weight(.semibold)).foregroundStyle(look.ink(l.tone)).lineLimit(1).layoutPriority(1)
                        }
                    }
                }.frame(maxWidth: .infinity, alignment: .leading).fixedSize(horizontal: false, vertical: true)
            }.privacySensitive().accessibilityElement(children: .combine)
        }
    }

    private func words(_ l: Line) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(l.title).font(name).foregroundStyle(look["text"]).lineLimit(1)
            if !l.sub.isEmpty { Text(l.sub).font(under).foregroundStyle(look["muted"]).lineLimit(size == .systemLarge && kind.look == "agenda" ? 2 : 1).multilineTextAlignment(.leading) }
        }
    }

    /// In the colour of what it says.
    private func bar(_ l: Line) -> some View { Capsule().fill(look[l.tone.isEmpty ? "bar" : l.tone]).frame(width: 3) }

    /// In the small one there is room for the name and one thing more.
    private func short(_ l: Line) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(l.title).font(name).lineLimit(1)
            if !l.label.isEmpty { Text(l.label).font(under.weight(.semibold)).foregroundStyle(kind.look == "agenda" && l.tone.isEmpty ? look["accentInk"] : look.ink(l.tone)).lineLimit(1) }
        }.privacySensitive().accessibilityElement(children: .combine)
    }

    // MARK: pieces

    private var nothing: some View { Text(frame.empty).font(.subheadline).foregroundStyle(look["muted"]).fixedSize(horizontal: false, vertical: true) }
    private func caption(_ s: String) -> some View { Text(s).font(.footnote.weight(.medium)).foregroundStyle(look["muted"]).lineLimit(2).minimumScaleFactor(0.9) }

    private func beside(_ b: Big) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 5) {
            Text(b.value).font(.system(size: 26, weight: .bold, design: .rounded)).foregroundStyle(look["accentInk"]).lineLimit(1)
            caption(b.text)
        }.accessibilityElement(children: .combine)
    }

    private func number(_ b: Big, _ height: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 4) {
                if kind.look == "streak" { Image(systemName: kind.symbol).font(.system(size: height * 0.62)).foregroundStyle(look[b.tone == "ok" ? "accent" : "muted"]) }
                Text(b.value).font(.system(size: height, weight: .bold, design: .rounded)).foregroundStyle(look[kind.look == "streak" ? "text" : "accentInk"]).minimumScaleFactor(0.5).lineLimit(1)
            }.widgetAccentable()
            caption(b.text)
        }.accessibilityElement(children: .combine)
    }

    // MARK: the Lock Screen

    #if !targetEnvironment(macCatalyst)
    @ViewBuilder private var lock: some View {
        let one = frame.items.first.map { l in [l.label, l.title].filter { !$0.isEmpty }.joined(separator: " · ") }, counts = kind.look == "countdown"
        switch size {
        case .accessoryInline:
            if let b = frame.big, !counts { Label("\(b.value) \(b.text)", systemImage: kind.symbol) } else { Label((kind.shortcuts ? frame.items.first?.title : one) ?? (frame.empty.isEmpty ? frame.title : frame.empty), systemImage: kind.symbol).privacySensitive(one != nil) }
        case .accessoryCircular:
            let value = frame.big?.value ?? frame.items.first?.label ?? "–"
            if kind.shortcuts {
                ZStack {
                    AccessoryWidgetBackground()
                    icon(frame.items.first).frame(width: 30, height: 30)
                }.widgetAccentable().accessibilityLabel(frame.items.first?.title ?? frame.title)
            } else             if let p = frame.progress { Gauge(value: min(max(p, 0), 1)) { Image(systemName: kind.symbol) } currentValueLabel: { Text(value) }.gaugeStyle(.accessoryCircularCapacity) } else {
                ZStack {
                    AccessoryWidgetBackground()
                    VStack(spacing: 0) {
                        Image(systemName: kind.symbol).font(value.isEmpty ? .title2 : .footnote)
                        if value.count > 5 { Text(value).font(.system(size: 11, weight: .bold)).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8).padding(.horizontal, 6) } else { Text(value).font(.title3.bold()).lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal, 5) }
                    }
                }.widgetAccentable().accessibilityElement(children: .combine)
            }
        default:
            VStack(alignment: .leading, spacing: 1) {
                let b = counts ? nil : frame.big, long = b.map { $0.value.count + $0.text.count > 14 } ?? false
                Label(b.map { long ? $0.value : "\($0.value) \($0.text)" } ?? frame.title, systemImage: kind.symbol).font(.headline).widgetAccentable().lineLimit(1).minimumScaleFactor(0.85)
                if long, let b { Text(b.text).font(.footnote).lineLimit(1) }
                ForEach(frame.items.prefix(long ? 1 : 2), id: \.self) { l in
                    HStack(spacing: 4) {
                        Text(l.title).lineLimit(1)
                        Spacer(minLength: 0)
                        Text(kind.look == "floor" ? l.sub : l.label).fontWeight(.semibold).lineLimit(1).layoutPriority(1)
                    }.font(.footnote).privacySensitive()
                }
                if frame.items.isEmpty { Text(frame.empty).font(.footnote).lineLimit(2) }
            }.frame(maxWidth: .infinity, alignment: .leading)
        }
    }
    #endif
}

/// The last seven days, today at the end with a ring around.
private struct Week: View {
    let days: [Int], dot: CGFloat
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let look = Look(scheme)
        HStack(spacing: dot * 0.36) {
            ForEach(Array(days.enumerated()), id: \.offset) { i, done in
                Circle().fill(look[done > 0 ? "accent" : "track"]).frame(width: dot, height: dot)
                    .overlay { if i == days.count - 1 { Circle().stroke(look["text"], lineWidth: 1.5).padding(-2.5) } }
            }
        }.padding(3).accessibilityHidden(true)
    }
}

private struct Ring: View {
    let part: Double, value: String, width: CGFloat
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let look = Look(scheme)
        ZStack {
            Circle().stroke(look["track"], lineWidth: width)
            Circle().trim(from: 0, to: min(max(part, 0), 1)).stroke(look["accent"], style: StrokeStyle(lineWidth: width, lineCap: .round)).rotationEffect(.degrees(-90)).widgetAccentable()
            Text(value).font(.system(.title3, design: .rounded).bold()).foregroundStyle(look["text"]).lineLimit(1).minimumScaleFactor(0.6).padding(.horizontal, width * 1.3)
        }.padding(width / 2)
    }
}

private extension Image {
    /// With its own colours also where the system tints the widgets (iOS 18 and newer).
    @ViewBuilder func fullColour() -> some View {
        if #available(iOS 18.0, *) { widgetAccentedRenderingMode(.fullColor) } else { self }
    }
}
