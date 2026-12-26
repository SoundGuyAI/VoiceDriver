import Foundation

struct WallTonesLine: Decodable {
    let effect: String?
    let id: String?
    let speaker: String?
    let text: String?
}

enum WallTonesEngine {
    static func loadTransmissions() throws -> [[WallTonesLine]] {
        guard let url = Bundle.main.url(forResource: "cypher-full", withExtension: "json") else {
            throw StoryLoadError.missingResource("cypher-full.json")
        }
        let data = try Data(contentsOf: url)
        return try JSONDecoder().decode([[WallTonesLine]].self, from: data)
    }

    static func clipPath(for line: WallTonesLine, voice: CypherVoice) -> String? {
        if let effect = line.effect {
            return "audio/story/\(effect).mp3"
        }
        guard let speaker = line.speaker, let id = line.id else { return nil }
        let narrator = voice == .female ? "male" : "female"
        let cast = speaker == "narrator" ? narrator : voice.rawValue
        return "audio/story/\(speaker)/\(cast)/\(id.lowercased()).mp3"
    }

    static func gapMilliseconds(after transmission: [WallTonesLine]) -> UInt64 {
        transmission.contains(where: { $0.speaker == "background" }) ? 650 : 950
    }
}

enum StoryLoadError: Error {
    case missingResource(String)
}
