import Foundation

struct DungeonState: Equatable {
    var scene = "ancestry"
    var ancestry: String?
    var role: String?
    var inspected: String?
    var path: String?
    var ending: String?
}

enum DungeonEngine {
    static func start() -> DungeonState { DungeonState() }

    static func choices(for state: DungeonState) -> [StoryChoice] {
        switch state.scene {
        case "ancestry":
            return [StoryChoice(word: "left", label: "Left"), StoryChoice(word: "right", label: "Right")]
        case "role":
            return [StoryChoice(word: "up", label: "Up"), StoryChoice(word: "down", label: "Down")]
        case "foyer", "sluice", "stair", "lantern":
            return [StoryChoice(word: "yes", label: "Yes"), StoryChoice(word: "no", label: "No")]
        case "inspect":
            return [StoryChoice(word: "one", label: "One"), StoryChoice(word: "five", label: "Five")]
        case "junction":
            return [StoryChoice(word: "left", label: "Left"), StoryChoice(word: "right", label: "Right")]
        default:
            return []
        }
    }

    static func clipPath(for state: DungeonState) -> String {
        let clip: String
        switch state.scene {
        case "sluice":
            clip = state.inspected == "dial" ? "sluice-dial" : "sluice-unmarked"
        case "stair":
            if state.inspected == "niche" {
                clip = "stair-token"
            } else {
                clip = state.role == "warrior" ? "stair-staff" : "stair-wand"
            }
        case "lantern":
            clip = "lantern-\(state.path ?? "dry-steps")"
        case "ending":
            clip = "ending-\(state.ending ?? "leave")"
        default:
            clip = state.scene
        }
        let directory: String
        if clip == "inspect" {
            directory = "dungeon"
        } else if clip == "ancestry" || clip == "role" {
            directory = "dungeon/narrator-identity"
        } else {
            directory = "dungeon/narrator-v2"
        }
        return "audio/\(directory)/\(clip).mp3"
    }

    static func answer(_ state: DungeonState, word: String) -> DungeonState {
        guard choices(for: state).contains(where: { $0.word == word }) else { return state }
        var next = state
        switch state.scene {
        case "ancestry":
            next.scene = "role"
            next.ancestry = word == "right" ? "dwarf" : "elf"
        case "role":
            next.scene = "foyer"
            next.role = word == "up" ? "warrior" : "wizard"
        case "foyer":
            next.scene = word == "yes" ? "inspect" : "junction"
        case "inspect":
            next.scene = "junction"
            next.inspected = word == "one" ? "dial" : "niche"
        case "junction":
            next.scene = word == "left" ? "sluice" : "stair"
        case "sluice":
            next.scene = "lantern"
            next.path = word == "yes" && state.inspected == "dial" ? "sluice-cleared" : "dry-steps"
        case "stair":
            next.scene = "lantern"
            next.path = word == "yes" ? "door-opened" : "dry-steps"
        case "lantern":
            next.scene = "ending"
            next.ending = word == "yes" ? "carry" : "leave"
        default:
            break
        }
        return next
    }
}
