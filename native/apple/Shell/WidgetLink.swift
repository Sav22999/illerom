import UIKit
import WebKit
import WidgetKit

/// Leaves to the widget of the app (../Widget) what it needs, and has it drawn again when something may have changed.
@MainActor
final class WidgetLink: NSObject, WKHTTPCookieStoreObserver {
    private weak var web: WKWebView?
    private var soon: Task<Void, Never>?

    init(_ web: WKWebView) {
        self.web = web
        super.init()
        if Site.asks { web.configuration.websiteDataStore.httpCookieStore.add(self) } else { tell(after: 6) } // signed in, or out
        NotificationCenter.default.addObserver(self, selector: #selector(leaving), name: UIScene.willDeactivateNotification, object: nil)
    }

    nonisolated func cookiesDidChange(in store: WKHTTPCookieStore) {
        Task { @MainActor in tell(after: 1) }
    }

    private func tell(after seconds: Int) {
        soon?.cancel()
        soon = Task {
            try? await Task.sleep(for: .seconds(seconds))
            if !Task.isCancelled { await tell() }
        }
    }

    /// The app is left: the widget shows what was done in it.
    @objc private func leaving() {
        let time = UIApplication.shared.beginBackgroundTask()
        Task {
            await tell()
            UIApplication.shared.endBackgroundTask(time)
        }
    }

    private func tell() async {
        guard let web, let url = web.url, App.owns(url) else { return }
        let session: Session?
        if Site.asks { session = await account(web) } else {
            // without an answer (no connection the first time, a page still loading) the widget stays as it is
            guard let said = await ask(web, "(await import(location.origin + '/\(App.slug)/widget.js')).default()") else { return }
            session = Session(cookie: "", lang: "", answer: Data(said.utf8))
        }
        if session != Session.read() { Session.save(session) }
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// nil: nobody is signed in.
    private func account(_ web: WKWebView) async -> Session? {
        let mine = await web.configuration.websiteDataStore.httpCookieStore.allCookies().filter {
            App.host.hasSuffix($0.domain.trimmingPrefix(".")) && ($0.path + "/").hasPrefix(App.folder)
        }
        if mine.isEmpty { return nil }
        // a page still loading does not know its language yet: then what it said the last time stays
        let said = await ask(web, "(document.readyState === 'complete' ? { lang: document.documentElement.lang, hash: location.hash, ...(window.IlleromWidget?.() ?? {}) } : null)")
        let now = (said.flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) } as? [String: Any])?.mapValues { "\($0)" }, old = Session.read()
        var query = now ?? old?.query ?? [:]
        let lang = query.removeValue(forKey: "lang") ?? old?.lang ?? "en"
        return Session(cookie: mine.map { "\($0.name)=\($0.value)" }.sorted().joined(separator: "; "), lang: lang, query: query)
    }

    private func ask(_ web: WKWebView, _ js: String) async -> String? {
        try? await web.callAsyncJavaScript("return JSON.stringify(await \(js))", contentWorld: .page) as? String
    }
}
