import SwiftUI
import WidgetKit

struct Entry: TimelineEntry {
    let date: Date
    let snapshot: Snapshot?
}

struct Schedule: TimelineProvider {
    let id: String
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), snapshot: nil) }
    func current() -> Entry {
        let value = Shared.store?.data(forKey: Shared.key).flatMap {
            try? JSONDecoder().decode(Snapshot.self, from: $0)
        }
        return Entry(date: Date(), snapshot: value)
    }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(current())
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        let first = current()
        var entries = [first]
        if let data = first.snapshot {
            if id == "prayer" || id == "timer" {
                for prayer in data.events where prayer.date > first.date {
                    entries.append(Entry(date: prayer.date, snapshot: data))
                }
            } else if data.counts[id] != nil && id != "reading" && data.reset > first.date {
                entries.append(Entry(date: data.reset, snapshot: data))
            }
        }
        completion(Timeline(entries: entries, policy: .never))
    }
}

struct Card: View {
    @Environment(\.widgetFamily) var family
    @Environment(\.colorScheme) var scheme
    @Environment(\.widgetRenderingMode) var mode
    let id: String
    let entry: Entry
    var data: Snapshot? { entry.snapshot }
    var lock: Bool { family == .accessoryRectangular }
    var dark: Bool {
        switch data?.themes[id] {
        case "light": return false
        case "dark": return true
        default: return scheme == .dark
        }
    }
    var background: some View {
        LinearGradient(colors: dark
            ? [Color(red:0.125,green:0.247,blue:0.412),Color(red:0.04,green:0.10,blue:0.20)]
            : [Color(red:0.94,green:0.97,blue:1),Color(red:0.73,green:0.875,blue:1)],
            startPoint:.topLeading,endPoint:.bottomTrailing)
    }
    var ink: Color {
        if lock || mode != .fullColor { return .primary }
        return dark ? Color(red:0.93,green:0.97,blue:1) : Color(red:0.06,green:0.20,blue:0.37)
    }
    var metric: Font { .system(size:lock ? 20 : 32, weight:.semibold, design:.rounded) }

    @ViewBuilder var content: some View {
        if let data, let count = data.counts[id], count.max > 0,
            id == "reading" || entry.date < data.reset, !lock || data.reveal {
            Text("\(count.value) / \(count.max)").font(metric).monospacedDigit().privacySensitive()
            if !lock {
                Text(id == "reading" ? "страниц" : id == "zikr" ? "повторений" : "прочитано").font(.caption)
                ProgressView(value: Double(count.value), total: Double(count.max))
                    .tint(ink).privacySensitive()
            }
        } else if id == "verse" {
            if let data, !lock {
                ViewThatFits(in: .vertical) {
                    Text(data.verse).font(.subheadline).lineLimit(nil).fixedSize(horizontal:false,vertical:true)
                    Text(data.verse).font(.caption).lineLimit(nil).fixedSize(horizontal:false,vertical:true)
                    Text("Аль-Бакара · 152").font(.headline)
                }
                Text(data.source).font(.caption2).lineLimit(1)
            } else { Text("Аль-Бакара · 152").font(.headline) }
        } else if id == "prayer" || id == "timer",
                  let prayer = data?.events.first(where: { $0.date > entry.date }) {
            if id == "timer" {
                Text(timerInterval: entry.date...prayer.date, countsDown: true)
                    .monospacedDigit().font(metric)
            } else { Text(prayer.time).font(metric).monospacedDigit() }
            Text(prayer.label + (id == "timer" ? " · " + prayer.time : "")).font(.caption)
        } else {
            Text("Открыть AZKAR").font(.headline)
        }
    }

    var face: some View {
        VStack(alignment:.leading, spacing:lock ? 1 : 5) {
            HStack(spacing:4) {
                Image(systemName:"moon.fill").widgetAccentable()
                Text(Catalog.names[id]!).fontWeight(.semibold)
            }.font(.caption).lineLimit(lock ? 1 : 2)
            content
        }
        .lineLimit(1).minimumScaleFactor(0.65)
        .frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.leading)
        .foregroundColor(ink)
        .widgetURL(URL(string:"azkartest://" + id))
    }
    @ViewBuilder var body: some View {
        if #available(iOS 17.0, *) {
            face.containerBackground(for:.widget) { background }
        } else if lock { face }
        else { face.padding(15).background(background) }
    }
}

private func azkarConfiguration(_ id: String) -> some WidgetConfiguration {
        StaticConfiguration(kind:"test.azkar." + id, provider:Schedule(id:id)) { entry in
            Card(id:id,entry:entry)
        }
        .configurationDisplayName(Text(Catalog.names[id]!))
        .description("Нажми, чтобы открыть раздел в AZKAR.")
        .supportedFamilies(id == "verse" ? [.systemMedium,.accessoryRectangular] :
            [.systemSmall,.systemMedium,.accessoryRectangular])
}

struct PrayerWidget: Widget {
    var body: some WidgetConfiguration { azkarConfiguration("prayer") }
}
struct TimerWidget: Widget {
    var body: some WidgetConfiguration { azkarConfiguration("timer") }
}
struct MorningWidget: Widget {
    var body: some WidgetConfiguration { azkarConfiguration("morning") }
}
struct EveningWidget: Widget {
    var body: some WidgetConfiguration { azkarConfiguration("evening") }
}
struct ZikrWidget: Widget {
    var body: some WidgetConfiguration { azkarConfiguration("zikr") }
}
struct VerseWidget: Widget {
    var body: some WidgetConfiguration { azkarConfiguration("verse") }
}
struct ReadingWidget: Widget {
    var body: some WidgetConfiguration { azkarConfiguration("reading") }
}

@main struct AzkarWidgets: WidgetBundle {
    var body: some Widget {
        PrayerWidget()
        TimerWidget()
        MorningWidget()
        EveningWidget()
        MoreWidgets().body
    }
}

struct MoreWidgets: WidgetBundle {
    var body: some Widget {
        ZikrWidget()
        VerseWidget()
        ReadingWidget()
    }
}
