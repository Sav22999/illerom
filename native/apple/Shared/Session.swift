import Foundation
import Security

/// The site and the app this is, for the app and for its widget (written by generate.mjs in the settings of both).
enum Site {
    /// Its widget is drawn from what the site answers, with the session of the app, or from what the page of the app says.
    static let asks = key("IlleromWidget") == "site"
    static let slug = key("IlleromSlug"), agent = key("IlleromAgent"), group = key("IlleromGroup"), version = key("CFBundleShortVersionString")
    static let start = URL(string: "https://www.illerom.eu\(key("IlleromStart"))")!
    /// "go" is what follows the first address of the app: "#/spaces", "?daily".
    static func page(_ go: String) -> URL { go.hasPrefix("#") || go.hasPrefix("?") ? URL(string: start.absoluteString + go) ?? start : start }
    private static func key(_ k: String) -> String { Bundle.main.object(forInfoDictionaryKey: k) as? String ?? "" }
}

/// What the app leaves to its widget, which has no pages and no sign-in of its own: the session of the site, the language of
/// the page and what the page adds; or, for a game without an account, the whole answer of its page. It never leaves this device: on iPhone and iPad it is in the keychain of the app, where
/// the widget may read too; on the Mac in the folder of the two (an app signed for GitHub has no such keychain).
struct Session: Codable, Equatable {
    var cookie: String
    var lang: String
    var query: [String: String] = [:]
    var answer: Data?

    static func read() -> Session? { load().flatMap { try? JSONDecoder().decode(Session.self, from: $0) } }

    /// nil: nobody is signed in any more.
    static func save(_ s: Session?) {
        guard let s, let d = try? JSONEncoder().encode(s) else { return store(nil) }
        store(d)
    }

    #if targetEnvironment(macCatalyst)
    private static var file: URL? { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Site.group)?.appendingPathComponent("session.json") }
    private static func load() -> Data? { file.flatMap { try? Data(contentsOf: $0) } }
    private static func store(_ d: Data?) {
        guard let file else { return }
        guard let d else { try? FileManager.default.removeItem(at: file); return }
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? d.write(to: file, options: .atomic)
        try? FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
    }
    #else
    private static let item: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: "widget", kSecAttrAccount: "session"]
    private static func load() -> Data? {
        var out: CFTypeRef?
        return SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
    }
    private static func store(_ d: Data?) {
        SecItemDelete(item as CFDictionary)
        guard let d else { return }
        // also with the device locked, once it has been unlocked: a widget updates at any time
        SecItemAdd(item.merging([kSecValueData: d, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil)
    }
    #endif
}
