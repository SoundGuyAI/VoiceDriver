import Foundation

enum StoryID: String, CaseIterable, Identifiable {
    case lab
    case full
    case outside
    case dungeon

    var id: String { rawValue }

    var title: String {
        switch self {
        case .lab: return "Cypher Lab"
        case .full: return "Wall Tones"
        case .outside: return "Outside Line"
        case .dungeon: return "Lantern Below"
        }
    }

    var usesCypherVoice: Bool {
        self == .lab || self == .full
    }
}

enum CypherVoice: String, CaseIterable, Identifiable {
    case female
    case male

    var id: String { rawValue }

    var title: String {
        switch self {
        case .female: return "Female"
        case .male: return "Male"
        }
    }
}

struct StoryChoice: Equatable, Identifiable {
    let word: String
    let label: String
    var id: String { word }
}

enum StoryPhase: Equatable {
    case idle
    case playing
    case awaitingChoice
    case finished
}

enum StoryCatalog {
    static let stories = StoryID.allCases

    static func audioURL(_ relativePath: String) -> URL? {
        let trimmed = relativePath
            .replacingOccurrences(of: "./", with: "")
            .trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let parts = trimmed.split(separator: "/").map(String.init)
        guard let file = parts.last else { return nil }
        let name = (file as NSString).deletingPathExtension
        let ext = (file as NSString).pathExtension.isEmpty ? "mp3" : (file as NSString).pathExtension
        let directory = parts.dropLast().joined(separator: "/")
        return Bundle.main.url(forResource: name, withExtension: ext, subdirectory: directory.isEmpty ? nil : directory)
    }
}
