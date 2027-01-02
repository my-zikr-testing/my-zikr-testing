import SwiftUI
import WebKit
import WidgetKit
import ActivityKit

@available(iOS 16.2, *)
@MainActor private enum ClockController {
    static func end(except next: Date? = nil) async {
        for clock in Activity<PrayerClock>.activities where clock.content.state.end != next {
            await clock.end(nil,dismissalPolicy:.immediate)
        }
    }
    static func start() async -> String {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else {return "Разреши Live Activities в настройках AZKAR."}
        let now=Date()
        guard let bytes=Shared.store?.data(forKey:Shared.key),
              let data=try? JSONDecoder().decode(Snapshot.self,from:bytes),
              let event=data.events.first(where:{$0.date>now}),
              event.date.timeIntervalSince(now)<=28800 else { return "Проверь расписание. До намаза должно быть не больше 8 часов." }
        await end()
        do {
            let state=PrayerClock.ContentState(start:now,end:event.date,label:event.label,time:event.time)
            _ = try Activity<PrayerClock>.request(attributes:PrayerClock(),
                     content:ActivityContent(state:state,staleDate:event.date),pushType:nil)
            return "Таймер запущен. После намаза карточку можно смахнуть."
        } catch {return "Не удалось запустить Live Activity. Проверь разрешения."}
    }
}

@main struct AzkarTest: App {
    @State private var route: URL?
    var body: some Scene {
        WindowGroup {
            Reader(route: $route)
                .onOpenURL { url in
                    if url.scheme == "azkartest", let id = url.host, Catalog.names[id] != nil || (id=="studio" && Catalog.names[url.lastPathComponent] != nil) {
                        route = url
                    }
                }
        }
    }
}

struct Reader: UIViewRepresentable {
    @Binding var route: URL?

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        var ready = false
        var route: Binding<URL?>
        let root = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web")!
        init(route: Binding<URL?>) { self.route = route }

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
            guard ready, let url = route.wrappedValue, let host = url.host else {return}
            if host == "studio", Catalog.names[url.lastPathComponent] != nil {
                let items=URLComponents(url:url,resolvingAgainstBaseURL:false)?.queryItems ?? []
                let fields=[url.lastPathComponent]+["place","art","theme"].map { field in
                    items.first(where:{$0.name==field})?.value ?? ""
                }
                view.callAsyncJavaScript("window.openWidgetStudio(...args)", arguments:["args":fields], in:nil, in:.page, completionHandler:nil)
            } else if Catalog.names[host] != nil {
                view.callAsyncJavaScript("window.openAzkarWidget(id)",arguments:["id":host],in:nil,in:.page,completionHandler:nil)
            }
            DispatchQueue.main.async { if self.route.wrappedValue == url { self.route.wrappedValue=nil } }
        }
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame, let view=message.webView, let json=message.body as? String else {return}
            if message.name == "azkarControl" {
                Task { @MainActor in
                    var available=false, running=false, info=""
                    if #available(iOS 16.2, *) {
                        available=ActivityAuthorizationInfo().areActivitiesEnabled
                        if json=="start" {info=await ClockController.start()}
                        if json=="stop" {await ClockController.end();info="Таймер остановлен."}
                        running = !Activity<PrayerClock>.activities.isEmpty
                    }
                    var result:[String:Any]=["available":available,"running":running,"message":info]
                    let configurations: [WidgetInfo]? = await withCheckedContinuation { continuation in
                        WidgetCenter.shared.getCurrentConfigurations { response in
                            continuation.resume(returning:try? response.get())
                        }
                    }
                    if let widgets=configurations {
                        result["installed"]=widgets.map { widget -> String in
                            let target = [WidgetFamily.accessoryInline,.accessoryCircular,.accessoryRectangular].contains(widget.family) ? "lock":"home"
                            return widget.kind.replacingOccurrences(of:"test.azkar.",with:"")+":"+target
                        }
                    }
                    view.callAsyncJavaScript("window.azkarWidgetStatus(state)",arguments:["state":result],in:nil,in:.page,completionHandler:nil)
                }
                return
            }
            guard message.name=="widgets",
                  let bytes = json.data(using: .utf8), bytes.count <= 16384,
                  let snapshot=try? JSONDecoder().decode(Snapshot.self, from: bytes),
                  let store = Shared.store, store.data(forKey: Shared.key) != bytes else { return }
            store.set(bytes, forKey: Shared.key)
            WidgetCenter.shared.reloadAllTimelines()
            if #available(iOS 16.2, *) {
                Task { @MainActor in
                    await ClockController.end(except:snapshot.events.first(where:{$0.date>Date()})?.date)
                }
            }
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(route: $route) }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        let coordinator = context.coordinator
        config.userContentController.add(coordinator, name: "widgets")
        config.userContentController.add(coordinator, name: "azkarControl")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = coordinator
        view.loadFileURL(coordinator.root, allowingReadAccessTo: coordinator.root.deletingLastPathComponent())
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {
        context.coordinator.open(view)
    }
}
