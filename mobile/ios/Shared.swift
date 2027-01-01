import Foundation

enum Shared {
    static let store = UserDefaults(suiteName: "group." + (Bundle.main.object(forInfoDictionaryKey: "AzkarID") as! String))
    static let key = "widgetData"
}

struct Snapshot: Decodable {
    struct Prayer: Decodable {
        let at: Int64
        let label, time: String
        var date: Date { Date(timeIntervalSince1970: Double(at)/1000) }
    }
    struct Count: Decodable {
        let value, max: Int
    }
    let events: [Prayer]
    let dayEnd: Int64
    let counts: [String:Count]
    let themes: [String:String]
    let reveal: Bool
    let verse, source: String
    var reset: Date { Date(timeIntervalSince1970: Double(dayEnd)/1000) }
}
