import SwiftUI
import WebKit
import WidgetKit

@main struct AzkarTest: App {
    @State private var route: String?
    var body: some Scene {
        WindowGroup {
            Reader(route: $route)
                .onOpenURL { url in
                    if url.scheme == "azkartest", let id = url.host, Catalog.names[id] != nil {
                        route = id
                    }
                }
        }
    }
}

struct Reader: UIViewRepresentable {
    @Binding var route: String?

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        var ready = false
        var route: Binding<String?>
        let root = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web")!
        init(route: Binding<String?>) { self.route = route }

        func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            decisionHandler(action.targetFrame?.isMainFrame == true &&
                action.request.url?.standardizedFileURL.path == root.path ? .allow : .cancel)
        }

        func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
            ready = true
            open(view)
        }
        func open(_ view: WKWebView) {
            guard ready, let id = route.wrappedValue, Catalog.names[id] != nil else { return }
            view.evaluateJavaScript("window.openAzkarWidget('\(id)')")
            DispatchQueue.main.async { self.route.wrappedValue = nil }
        }
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, let json = message.body as? String,
                  let bytes = json.data(using: .utf8), bytes.count <= 16384,
                  (try? JSONDecoder().decode(Snapshot.self, from: bytes)) != nil,
                  let store = Shared.store, store.data(forKey: Shared.key) != bytes else { return }
            store.set(bytes, forKey: Shared.key)
            WidgetCenter.shared.reloadAllTimelines()
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(route: $route) }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        let coordinator = context.coordinator
        config.userContentController.add(coordinator, name: "widgets")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = coordinator
        view.loadFileURL(coordinator.root, allowingReadAccessTo: coordinator.root.deletingLastPathComponent())
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {
        context.coordinator.open(view)
    }
}
