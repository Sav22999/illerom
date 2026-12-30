import UIKit

/// Which app of Illerom this is: written by generate.mjs in the settings of its target, read here from Info.plist.
enum App {
    static let host = "www.illerom.eu"
    static let slug = key("IlleromSlug"), name = key("CFBundleDisplayName"), agent = key("IlleromAgent")
    /// Everything of the app is under this folder of the site.
    static let folder = "/\(slug)/"
    /// The folder it had before it changed name, when it did: its links and the return from SavAccount pass there, and the site sends them here.
    private static let was = key("IlleromWas")
    static let start = URL(string: "https://\(host)\(key("IlleromStart"))")!
    /// The camera is used (FoodTrack reads barcodes): WebKit has it switched off for Mac Catalyst.
    static let camera = key("IlleromCamera") == "YES"
    static let version = key("CFBundleShortVersionString")

    private static func key(_ k: String) -> String { Bundle.main.object(forInfoDictionaryKey: k) as? String ?? "" }

    /// A page of this app, not the portal or another project.
    static func owns(_ u: URL) -> Bool { u.scheme == "https" && u.host?.lowercased() == host && ((u.path + "/").hasPrefix(folder) || !was.isEmpty && (u.path + "/").hasPrefix("/\(was)/")) }
}

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        Downloads.sweep()
        return true
    }

    /// The menus of the Mac, and of a keyboard on iPad: only what makes sense here, and what a browser would have.
    override func buildMenu(with builder: UIMenuBuilder) {
        super.buildMenu(with: builder)
        guard builder.system == .main else { return }
        for menu in [UIMenu.Identifier.newScene, .openRecent, .document, .toolbar, .format, .help] { builder.remove(menu: menu) }
        builder.insertChild(UIMenu(title: "", options: .displayInline, children: [
            UIKeyCommand(title: String(localized: "Back"), action: #selector(PageController.goBack), input: "[", modifierFlags: .command),
            UIKeyCommand(title: String(localized: "Reload"), action: #selector(PageController.reload), input: "r", modifierFlags: .command),
        ]), atStartOfMenu: .view)
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let page = PageController()
    private var answered = false

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        #if targetEnvironment(macCatalyst)
        scene.titlebar?.titleVisibility = .hidden
        scene.sizeRestrictions?.minimumSize = CGSize(width: 380, height: 600)
        #endif
        let w = UIWindow(windowScene: scene)
        w.rootViewController = page
        w.tintColor = UIColor(named: "AccentColor")
        w.makeKeyAndVisible()
        window = w
        if let u = page.savAccount.answer(options.urlContexts) { return page.finish(u) }
        page.load((options.userActivities.compactMap(\.webpageURL) + options.urlContexts.map(\.url)).first(where: App.owns) ?? App.start)
    }

    /// The answer of the SavAccount app; or a tap on the widget, with the app already open. The first address is where it already is.
    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        if let u = page.savAccount.answer(contexts) { answered = true; page.finish(u) } else if let u = contexts.map(\.url).first(where: App.owns), u != App.start { page.load(u) }
    }

    /// Back from the SavAccount app, whose answer comes about now, if it comes.
    func sceneDidBecomeActive(_ scene: UIScene) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [self] in
            if !answered { page.stay() }
        }
    }
    func sceneDidEnterBackground(_ scene: UIScene) { answered = false }

    /// A link to the app (an invitation to a game, to a household…), opened from another one.
    func scene(_ scene: UIScene, continue activity: NSUserActivity) {
        if let u = activity.webpageURL, App.owns(u) { page.load(u) }
    }
}
