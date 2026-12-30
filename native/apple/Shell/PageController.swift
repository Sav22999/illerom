import SafariServices
import UIKit
import UserNotifications
import WebKit

/// The app: its pages on the site (https://www.illerom.eu/<app>/) in a WKWebView, with what a web page alone does not have
/// here (page.js). The same on iPhone, iPad and Mac (Mac Catalyst).
final class PageController: UIViewController {
    private var web: WKWebView!
    private var cover: UIView?
    private var watching: NSKeyValueObservation?
    private var saved: [ObjectIdentifier: URL] = [:]
    private var popup: Popup?
    private var lost: URL?
    private var tries = 0
    private var light: Bool?
    private var widget: WidgetLink?
    let savAccount = SavAccount()
    /// From the way to the SavAccount app until the page it sends back is ready: the sign-in left behind would look as if nothing had happened.
    private var signing = false

    private static let bridge: String = {
        guard let url = Bundle.main.url(forResource: "page", withExtension: "js"), let s = try? String(contentsOf: url, encoding: .utf8) else { fatalError("page.js") }
        return s
    }()

    init() {
        super.init(nibName: nil, bundle: nil)
        let c = WKWebViewConfiguration()
        c.limitsNavigationsToAppBoundDomains = true // with WKAppBoundDomains in Info.plist: the service workers run, the pages work offline
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = [] // the sounds of a game do not wait for a tap
        // "Safari": some libraries (FileSaver, of the PDFs of MyCurriculum) take a page without it for a web view that cannot save
        c.applicationNameForUserAgent = "Safari/605.1.15 \(App.agent)/iOS \(App.version)"
        c.userContentController.addScriptMessageHandler(Door(self), contentWorld: .page, name: "illerom")
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        if #available(iOS 26.0, *) { web.scrollView.topEdgeEffect.isHidden = true } // no veil of the system over the header of the page
        #if DEBUG
        web.isInspectable = true
        #endif
        widget = WidgetLink(web)
    }
    required init?(coder: NSCoder) { fatalError() }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Background")
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        // under the clock and beside the camera there is the colour of the page, as in the app for Android; at the bottom the
        // pages know the bar of the system (safe-area-inset-bottom)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor), web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor), web.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
        ])
        showCover(Loading())
        watching = web.observe(\.canGoBack, options: .initial) { w, _ in MainActor.assumeIsolated { w.allowsBackForwardNavigationGestures = w.canGoBack } }
    }

    /// The colour of the page (its theme is chosen in the page): behind it, and with a clock that can be read on it.
    private func dress(_ c: [Double]) {
        guard c.count == 3 else { return }
        view.backgroundColor = UIColor(red: c[0] / 255, green: c[1] / 255, blue: c[2] / 255, alpha: 1)
        light = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] < 128
        setNeedsStatusBarAppearanceUpdate()
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { cover != nil && !signing ? .default : light.map { $0 ? .lightContent : .darkContent } ?? .default }

    func load(_ url: URL) {
        lost = nil
        Task {
            let state = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
            let can = switch state { case .authorized, .provisional, .ephemeral: "granted"; case .denied: "denied"; default: "default" }
            let content = web.configuration.userContentController
            content.removeAllUserScripts()
            content.addUserScript(WKUserScript(source: "{ const APP = \(Self.json(["slug": App.slug, "notifications": can]));\n\(Self.bridge)\n}", injectionTime: .atDocumentStart, forMainFrameOnly: true, in: .page))
            web.load(URLRequest(url: url))
        }
    }

    @objc func goBack() { if web.canGoBack { web.goBack() } }
    @objc func reload() { if cover is UIContentUnavailableView { again() } else { web.reload() } }

    private static func json(_ v: Any) -> String { String(data: (try? JSONSerialization.data(withJSONObject: v)) ?? Data("null".utf8), encoding: .utf8)! }

    // MARK: where a link goes

    /// Signing in with SavAccount goes to its page and comes back.
    private static func signIn(_ u: URL) -> Bool { u.scheme == "https" && (u.host?.lowercased() == "savaccount.eu" || u.host?.lowercased().hasSuffix(".savaccount.eu") == true) }

    /// True when the link was taken out of the app: the SavAccount app, another site, an email, a phone number.
    private func route(_ u: URL) -> Bool {
        if App.owns(u) { return false }
        let page = web.backForwardList.currentItem?.url // web.url may already be the address that is opening
        if let asked = SavAccount.button(u, on: page) {
            let inHere = { [weak self] in self?.stay(); _ = self?.web.load(URLRequest(url: asked)) }
            if savAccount.takes(asked, now: true, otherwise: inHere) { waitForSignIn() } else { inHere() }
            return true
        }
        if Self.signIn(u) { // from a page of SavAccount to another one there is nothing to ask
            guard page.map(Self.signIn) != true, savAccount.takes(u, otherwise: { [weak self] in self?.stay(); self?.web.load(URLRequest(url: u)) }) else { return false }
            waitForSignIn()
            return true
        }
        browse(u)
        return true
    }

    fileprivate func follow(_ u: URL) { if !route(u) { web.load(URLRequest(url: u)) } }

    private func browse(_ u: URL) {
        switch u.scheme?.lowercased() ?? "" {
        case "https", "http": top.present(SFSafariViewController(url: u), animated: true)
        case "mailto", "tel", "sms", "facetime", "maps": UIApplication.shared.open(u)
        default: break
        }
    }

    // MARK: signing in in the SavAccount app

    private func waitForSignIn() {
        signing = true
        let c = Loading(String(localized: "Signing in…"))
        if let light { c.overrideUserInterfaceStyle = light ? .dark : .light } // of the theme of the page
        showCover(c)
    }

    /// Back with the answer.
    func finish(_ u: URL) {
        waitForSignIn()
        load(u)
    }

    /// Back without an answer: cancelled there, or the app was only opened again. The page is still where it was.
    func stay() {
        guard signing else { return }
        signing = false
        showCover(nil)
    }

    /// The page is arriving, and asks who is signed in: the cover goes when it has everything it asked for.
    private func arriving() {
        let settled = """
            (() => {
              if (!window.signingIn) {
                const ask = window.fetch, now = window.signingIn = { asking: 0 };
                window.fetch = function () { now.asking++; return ask.apply(this, arguments).finally(() => now.asking--); };
              }
              return document.readyState === 'complete' && !window.signingIn.asking ? performance.getEntriesByType('resource').length : -1;
            })()
            """
        Task {
            var quiet = 0, seen = -1
            for _ in 0..<100 where signing && quiet < 4 {
                let n = (try? await web.evaluateJavaScript(settled)) as? Int ?? -1
                (quiet, seen) = (n >= 0 && n == seen ? quiet + 1 : 0, n)
                try? await Task.sleep(for: .milliseconds(100))
            }
            stay()
        }
    }

    // MARK: covers

    private func showCover(_ v: UIView?) {
        let old = cover
        cover = v
        if let v {
            v.frame = view.bounds
            v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            v.backgroundColor = UIColor(named: "Background")
            view.addSubview(v)
            old?.removeFromSuperview()
        } else if let old {
            UIView.animate(withDuration: 0.2, animations: { old.alpha = 0 }) { _ in old.removeFromSuperview() }
        }
        setNeedsStatusBarAppearanceUpdate()
    }

    private func failed(_ error: Error) {
        let e = error as NSError
        // stopped by a new page, by a download or by a link opened elsewhere: nothing went wrong
        if (e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled) || (e.domain == "WebKitErrorDomain" && e.code == 102) {
            if web.url != nil, !signing { showCover(nil) }
            return
        }
        lost = e.userInfo[NSURLErrorFailingURLErrorKey] as? URL ?? web.url
        // the first page of a cold start may ask before the service worker is up: once it is, the app opens offline too
        if tries < 2 {
            tries += 1
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4 * Double(tries)) { [weak self] in self?.load(self?.lost ?? App.start) }
            return
        }
        var c = UIContentUnavailableConfiguration.empty()
        c.image = UIImage(systemName: "wifi.slash")
        c.text = String(localized: "No connection")
        c.secondaryText = String(localized: "Check the connection and try again.")
        c.button = .borderedProminent()
        c.button.title = String(localized: "Try again")
        c.buttonProperties.primaryAction = UIAction { [weak self] _ in self?.again() }
        signing = false
        showCover(UIContentUnavailableView(configuration: c))
    }

    private func again() {
        tries = 0
        showCover(Loading())
        load(lost ?? App.start)
    }

    private func say(_ message: String) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        top.present(a, animated: true)
    }

    /// The screen in front, where a window can be shown.
    private var top: UIViewController {
        var c: UIViewController = self
        while let next = c.presentedViewController, !next.isBeingDismissed { c = next }
        return c
    }

    fileprivate var middle: CGRect { CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1) }
}

// MARK: - what the page asks

/// The web view keeps its handler: this one does not keep the page.
private final class Door: NSObject, WKScriptMessageHandlerWithReply {
    private weak var page: PageController?
    init(_ page: PageController) { self.page = page }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard let page else { return replyHandler(nil, "closed") }
        page.asked(message, replyHandler)
    }
}

extension PageController {
    fileprivate func asked(_ message: WKScriptMessage, _ reply: @escaping (Any?, String?) -> Void) {
        // only the pages of the app, never a frame inside them
        guard message.frameInfo.isMainFrame, let url = web.url, App.owns(url), let body = message.body as? [String: Any], let name = body["name"] as? String else { return reply(nil, "refused") }
        switch name {
        case "colour":
            dress(body["rgb"] as? [Double] ?? [])
            reply(true, nil)
        case "print":
            printPage()
            reply(true, nil)
        case "askNotifications":
            Task { reply((try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) == true ? "granted" : "denied", nil) }
        case "notify":
            let n = UNMutableNotificationContent()
            n.title = body["title"] as? String ?? App.name
            n.body = body["body"] as? String ?? ""
            // a moment later: with the app in front it would not be seen
            UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "page", content: n, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)))
            reply(true, nil)
        default:
            reply(nil, "unknown")
        }
    }

    private func printPage() {
        let p = UIPrintInteractionController.shared, info = UIPrintInfo.printInfo()
        info.jobName = web.title ?? App.name
        info.outputType = .general
        p.printInfo = info
        p.printFormatter = web.viewPrintFormatter()
        if traitCollection.userInterfaceIdiom == .pad { p.present(from: middle, in: view, animated: true) } else { p.present(animated: true) }
    }
}

// MARK: - pages and downloads

enum Downloads {
    static let folder = FileManager.default.temporaryDirectory.appendingPathComponent("downloads")
    static func sweep() { try? FileManager.default.removeItem(at: folder) }
}

extension PageController: WKNavigationDelegate, WKDownloadDelegate {
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let u = action.request.url else { return decisionHandler(.cancel) }
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let frame = action.targetFrame else {
            // a new window: over the app, so that what one was doing stays there. An empty one waits for its address (createWebViewWith)
            if u.absoluteString.isEmpty || u.scheme == "about" { return decisionHandler(.allow) }
            if u.scheme == "blob" { return decisionHandler(.download) }
            if Self.signIn(u) { follow(u) } else { browse(u) }
            return decisionHandler(.cancel)
        }
        if !frame.isMainFrame || u.scheme == "about" { return decisionHandler(.allow) }
        if u.scheme == "blob" || u.scheme == "data" { return decisionHandler(.cancel) }
        decisionHandler(route(u) ? .cancel : .allow)
    }

    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void) {
        let kept = (r.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition")?.lowercased().hasPrefix("attachment") ?? false
        decisionHandler(kept || !r.canShowMIMEType ? .download : .allow)
    }

    func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
        tries = 0
        if !signing { showCover(nil) }
    }
    func webView(_ w: WKWebView, didCommit navigation: WKNavigation!) {
        if signing { arriving() }
        if SavAccount.isPage(w.url), SavAccount.installed { w.evaluateJavaScript("document.documentElement.dataset.savaccountInstalled = ''; 0") }
    }
    func webView(_ w: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    func download(_ d: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String, completionHandler: @escaping @MainActor (URL?) -> Void) {
        let dir = Downloads.folder.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(name.isEmpty ? "file" : (name as NSString).lastPathComponent)
        saved[ObjectIdentifier(d)] = url
        completionHandler(url)
    }

    /// The file is ready: "Save to Files", or any app that takes it.
    func downloadDidFinish(_ d: WKDownload) {
        guard let url = saved.removeValue(forKey: ObjectIdentifier(d)) else { return }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = middle
        share.popoverPresentationController?.permittedArrowDirections = []
        share.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        top.present(share, animated: true)
    }

    func download(_ d: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saved[ObjectIdentifier(d)] = nil
        say(String(localized: "The file could not be saved"))
    }
}

// MARK: - windows and permissions

extension PageController: WKUIDelegate {
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        let p = Popup(c) { [weak self] u in
            self?.popup = nil
            self?.browse(u)
        }
        popup = p
        return p.web
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        top.present(a, animated: true)
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: String(localized: "Cancel"), style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        top.present(a, animated: true)
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: String(localized: "Cancel"), style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text ?? "") })
        top.present(a, animated: true)
    }

    /// The camera only for the app that reads barcodes; then iOS asks the person. Never the microphone.
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        decisionHandler(App.camera && type == .camera && frame.isMainFrame && origin.host == App.host ? .grant : .deny)
    }
}

/// A window opened empty by a page (window.open()): never seen, it only gives the address it goes to.
private final class Popup: NSObject, WKNavigationDelegate {
    let web: WKWebView
    private let go: (URL) -> Void
    init(_ c: WKWebViewConfiguration, go: @escaping (URL) -> Void) {
        web = WKWebView(frame: .zero, configuration: c)
        self.go = go
        super.init()
        web.navigationDelegate = self
    }
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let u = action.request.url, u.scheme != "about" else { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        go(u)
    }
}

/// While the app opens: its icon.
private final class Loading: UIView {
    init(_ text: String? = nil) {
        super.init(frame: .zero)
        let icon = UIImageView(image: UIImage(named: "Logo")), wheel = UIActivityIndicatorView(style: .medium)
        icon.layer.cornerRadius = 20
        icon.layer.cornerCurve = .continuous
        icon.clipsToBounds = true
        wheel.startAnimating()
        let s = UIStackView(arrangedSubviews: [icon, wheel])
        if let text {
            let l = UILabel()
            l.text = text
            l.font = .preferredFont(forTextStyle: .body)
            l.adjustsFontForContentSizeCategory = true
            l.textColor = .secondaryLabel
            s.addArrangedSubview(l)
        }
        s.axis = .vertical
        s.alignment = .center
        s.spacing = 24
        s.translatesAutoresizingMaskIntoConstraints = false
        addSubview(s)
        NSLayoutConstraint.activate([icon.widthAnchor.constraint(equalToConstant: 88), icon.heightAnchor.constraint(equalToConstant: 88), s.centerXAnchor.constraint(equalTo: centerXAnchor), s.centerYAnchor.constraint(equalTo: centerYAnchor)])
        isAccessibilityElement = true
        accessibilityLabel = text ?? App.name
    }
    required init?(coder: NSCoder) { fatalError() }
}
