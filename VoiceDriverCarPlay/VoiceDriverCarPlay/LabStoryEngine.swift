import Foundation

struct LabStoryEngine {
    private(set) var node = "intro"

    mutating func reset() {
        node = "intro"
    }

    func clipPath(voice: CypherVoice, clip: String) -> String {
        "audio/\(voice.rawValue)/\(clip).mp3"
    }

    mutating func answer(_ word: String) -> (response: String?, next: String)? {
        guard word == "yes" || word == "no" else { return nil }
        if node == "intro" || node == "retry" {
            let next = word == "yes" ? "q2" : "retry"
            node = next
            return (nil, next)
        }
        if node == "q2" {
            node = "q3"
            return ("q2-\(word)", "q3")
        }
        if node == "q3" {
            node = "end"
            return ("q3-\(word)", "end")
        }
        return nil
    }

    var waitingForAnswer: Bool {
        node != "end"
    }
}
