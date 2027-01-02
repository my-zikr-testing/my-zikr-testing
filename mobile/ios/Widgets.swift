import SwiftUI
import WidgetKit
import ActivityKit
import ImageIO

private enum Artwork {
    static func image(_ scene: String) -> UIImage? {
        let sunset = scene == "mosque"
        guard scene != "glass",
              let url = Bundle.main.url(forResource: sunset ? "sunset" : "day", withExtension:"webp", subdirectory:"Scenes"),
              let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        let options: [CFString:Any] = [kCGImageSourceCreateThumbnailFromImageAlways:true,
            kCGImageSourceThumbnailMaxPixelSize:1080, kCGImageSourceShouldCacheImmediately:true]
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        if sunset { return UIImage(cgImage:image) }
        let row = scene == "moon" ? 1 : scene == "beads" ? 2 : 0
        let h = image.height/3
        let rect = CGRect(x:0,y:row*h+2,width:image.width,height:h-4)
        guard let crop = image.cropping(to:rect) else { return nil }
        return UIImage(cgImage:crop)
    }
}

struct Landscape: View {
    let scene: String
    let dark: Bool
    let dense: Bool
    var body: some View {
        let base = dark ? Color(red:0.035,green:0.115,blue:0.24) : Color(red:0.93,green:0.97,blue:1)
        GeometryReader { area in
            ZStack {
                base
                if let picture = Artwork.image(scene) {
                    Image(uiImage:picture).resizable().scaledToFill()
                        .frame(width:area.size.width,height:area.size.height,alignment:.trailing).clipped()
                }
                LinearGradient(stops:[
                    .init(color:base.opacity(0.98),location:0),
                    .init(color:base.opacity(0.88),location:dense ? 0.67 : 0.48),
                    .init(color:base.opacity(dense ? 0.45 : 0.09),location:1)
                ],startPoint:.bottomLeading,endPoint:.topTrailing)
            }.frame(width:area.size.width,height:area.size.height).clipped()
        }
    }
}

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
        guard context.isPreview else { completion(current()); return }
        // Do not surface the user's real progress in the gallery.
        let now=Date()
        let example=Snapshot(events:[.init(at:Int64(now.addingTimeInterval(3600).timeIntervalSince1970*1000),label:"Зухр",time:"13:10")],
            dayEnd:Int64(now.addingTimeInterval(6000).timeIntervalSince1970*1000),
            counts:["morning":.init(value:5,max:12),"evening":.init(value:3,max:12),
                    "zikr":.init(value:19,max:33),"reading":.init(value:32,max:604)],
            themes:[:],art:nil,reveal:true,verse:"«Поминайте Меня, и Я буду помнить о вас. Благодарите Меня и не будьте неблагодарны Мне».",source:"Коран · Аль-Бакара, 152")
        completion(Entry(date:now,snapshot:example))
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
    var lock: Bool { family == .accessoryRectangular || family == .accessoryInline || family == .accessoryCircular }
    var scene: String {
        if let art = data?.art?[id] { return art }
        switch id {
        case "timer","evening":return "moon"
        case "reading","morning":return "dawn"
        case "zikr":return "beads"
        default:return "mosque"
        }
    }
    var dark: Bool {
        switch data?.themes[id] {
        case "light": return false
        case "dark": return true
        default: return scheme == .dark
        }
    }
    @ViewBuilder var background: some View {
        if !lock && mode == .fullColor {
            Landscape(scene:scene,dark:dark,dense:family == .systemSmall || id == "verse")
        } else { Color.clear }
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

    var shortText: String {
        if let data, let count=data.counts[id], data.reveal, count.max > 0,
            id == "reading" || entry.date < data.reset { return "\(count.value)/\(count.max)" }
        if id=="verse" { return "2:152" }
        if (id=="timer" || id=="prayer"), let event=data?.events.first(where:{$0.date>entry.date}) {
            return event.time
        }
        return "AZKAR"
    }
    @ViewBuilder var face: some View {
        if family == .accessoryInline {
            Text("\(Catalog.names[id]!) · \(shortText)").privacySensitive()
        } else if family == .accessoryCircular {
            VStack(spacing:1) {
                Image(systemName:"moon.stars.fill")
                Text(shortText).font(.caption2.bold()).minimumScaleFactor(0.55).lineLimit(1).privacySensitive()
            }
        } else { regular }
    }
    var regular: some View {
        VStack(alignment:.leading, spacing:lock ? 1 : 5) {
            if !lock && family != .systemSmall && id != "verse" {
                Text("AZKAR").font(.caption2.bold()).tracking(1.7)
            }
            HStack(spacing:4) {
                Image(systemName:"moon.stars.fill").widgetAccentable()
                Text(Catalog.names[id]!).fontWeight(.semibold)
            }.font(.caption).lineLimit(lock ? 1 : 2)
            content
        }
        .lineLimit(1).minimumScaleFactor(0.65)
        .frame(maxWidth:.infinity,maxHeight:.infinity,alignment:.leading)
        .foregroundColor(ink)

    }
    var body: some View { framed.widgetURL(URL(string:"azkartest://" + id)) }
    @ViewBuilder var framed: some View {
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
        .supportedFamilies(id == "verse" ? [.systemMedium,.accessoryRectangular,.accessoryInline,.accessoryCircular] :
            [.systemSmall,.systemMedium,.accessoryRectangular,.accessoryInline,.accessoryCircular])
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
        if #available(iOS 16.2, *) { PrayerActivity() }
    }
}

@available(iOS 16.2, *)
struct PrayerActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: PrayerClock.self) { context in
            let prayer=context.state
            HStack {
                VStack(alignment:.leading,spacing:4) {
                    Label("AZKAR",systemImage:"moon.stars.fill").font(.caption.bold())
                    Text(prayer.label+" · "+prayer.time).font(.headline)
                }
                Spacer()
                if context.isStale { Text("Проверь расписание").font(.caption) }
                else {
                    Text(timerInterval:prayer.start...prayer.end,countsDown:true)
                        .font(.title2.bold()).monospacedDigit().multilineTextAlignment(.trailing)
                }
            }.foregroundStyle(.white).padding(18)
             .background(Landscape(scene:"mosque",dark:true,dense:true))
             .activityBackgroundTint(.black).activitySystemActionForegroundColor(.white)
             .widgetURL(URL(string:"azkartest://timer"))
        } dynamicIsland: { context in
            let prayer=context.state
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Label("AZKAR",systemImage:"moon.stars.fill") }
                DynamicIslandExpandedRegion(.trailing) { Text(prayer.label+" · "+prayer.time) }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(timerInterval:prayer.start...prayer.end,countsDown:true).font(.title.bold()).monospacedDigit()
                }
            } compactLeading: { Image(systemName:"moon.stars.fill") }
              compactTrailing: { Text(prayer.time).font(.caption.monospacedDigit()) }
              minimal: { Image(systemName:"moon.fill") }
              .widgetURL(URL(string:"azkartest://timer"))
        }
    }
}
