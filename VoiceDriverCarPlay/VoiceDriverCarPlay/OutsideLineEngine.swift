import Foundation

struct OutsideLineState: Equatable {
    var scene = "hear"
    var nameChecks = 0
    var outcome: String?
    var code: String
    var lotteryDigits: [Int] = []
    var retryStep: Int?
    var minutes: String?
    var echoDigit: Int?
    var leadInPlayed = false
}

struct OutsideBeat {
    var clip: String?
    var leadIn: String?
    var extraClips: [String]
    var choices: [StoryChoice]
    var action: Bool
    var playtestEnd: Bool
}

enum OutsideLineEngine {
    static let digitWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
    static let microwaveChoices = ["one", "two", "three"]
    static let microwaveResult = ["one": "microwave-cold", "two": "microwave-right", "three": "microwave-hot"]
    static let hearingScenes = ["hear", "retry-setting", "retry-mic", "retry-one", "retry-loop"]
    static let recordedScenes: Set<String> = [
        "hear", "retry-setting", "retry-mic", "retry-one",
        "retry-closer", "retry-side", "retry-case", "retry-table", "retry-meter", "retry-still", "retry-keep-trying",
        "connected",
        "microwave", "microwave-too-long", "microwave-wait", "microwave-cold", "microwave-right", "microwave-hot",
        "control-arrive", "control-code", "control-app", "control-lottery", "control-done",
        "dorm-start", "dorm-plant-yes", "dorm-plant-no", "dorm-pizza", "dorm-pizza-yes", "dorm-pizza-no",
        "dorm-laundry", "dorm-laundry-yes", "dorm-laundry-no",
        "kitchen-letters", "kitchen-open-yes", "kitchen-open-no", "kitchen-guess", "kitchen-guess-yes", "kitchen-guess-no", "kitchen-wrap",
        "control-simple", "control-biology-yes", "control-biology-no", "control-sentience", "control-sentience-yes", "control-sentience-no", "control-wrap",
        "dorm-socks", "dorm-socks-yes", "dorm-socks-no", "dorm-crush", "dorm-crush-yes", "dorm-crush-no", "dorm-wrap",
        "name", "help", "door", "open", "closed", "ballot", "leave"
    ]
    static let beatTwoSettings: Set<String> = ["kitchen-letters", "control-simple", "dorm-socks"]
    static let actionScenes: Set<String> = [
        "connected", "microwave-wait", "microwave-cold", "microwave-right", "microwave-hot",
        "control-arrive", "control-code", "control-app", "control-done",
        "dorm-plant-yes", "dorm-plant-no", "dorm-pizza-yes", "dorm-pizza-no", "dorm-laundry-yes", "dorm-laundry-no",
        "kitchen-open-yes", "kitchen-open-no", "kitchen-guess-yes", "kitchen-guess-no", "kitchen-wrap",
        "control-biology-yes", "control-biology-no", "control-sentience-yes", "control-sentience-no", "control-wrap",
        "dorm-socks-yes", "dorm-socks-no", "dorm-crush-yes", "dorm-crush-no",
        "open", "closed"
    ]
    static let questionScenes: Set<String> = [
        "hear", "retry-setting", "retry-mic", "retry-one", "retry-loop",
        "microwave", "microwave-too-long", "control-lottery",
        "dorm-start", "dorm-pizza", "dorm-laundry",
        "kitchen-letters", "kitchen-guess", "control-simple", "control-sentience", "dorm-socks", "dorm-crush",
        "name", "help", "door"
    ]

    static func start() -> OutsideLineState {
        OutsideLineState(code: freshGameCode())
    }

    static func freshGameCode() -> String {
        String(1000 + Int.random(in: 0..<9000))
    }

    static func hearingRetry(_ step: Int) -> String {
        let first = ["retry-closer", "retry-side", "retry-case", "retry-table", "retry-meter", "retry-still", "retry-keep-trying"]
        if step >= 4 && step - 4 < first.count {
            return first[step - 4]
        }
        let rotating = ["retry-closer", "retry-side", "retry-one"]
        let index = ((step - 11) % rotating.count + rotating.count) % rotating.count
        return rotating[index]
    }

    static func recordingKey(_ state: OutsideLineState) -> String {
        state.scene == "retry-loop" ? hearingRetry(state.retryStep ?? 4) : state.scene
    }

    static func beat(for state: OutsideLineState) -> OutsideBeat {
        let id = recordingKey(state)
        var clip = recordedScenes.contains(id) ? "audio/outside-line/\(id == "hear" ? "opening-hear" : id).mp3" : nil
        var leadIn: String?
        var extra: [String] = []
        if id == "control-code" {
            extra = grantCodeRead(state.code)
        }
        if id == "hear" {
            leadIn = "audio/outside-line/line-start.mp3"
        }
        if id == "control-arrive" || id == "dorm-start" || beatTwoSettings.contains(id) {
            leadIn = "audio/outside-line/line-switch.mp3"
        }
        if let echo = state.echoDigit, id == "control-lottery" || id == "control-done" {
            leadIn = "audio/outside-line/sam-digit-\(echo).mp3"
        }
        var choices: [StoryChoice] = []
        if id == "control-lottery" {
            let n = state.lotteryDigits.count
            if n > 0 { clip = nil }
            choices = digitWords.enumerated().map { StoryChoice(word: $0.element, label: String($0.offset)) }
        } else if id == "microwave" || id == "microwave-too-long" {
            choices = microwaveChoices.map { StoryChoice(word: $0, label: $0.capitalized) }
        } else if questionScenes.contains(state.scene) || questionScenes.contains(id) {
            choices = [StoryChoice(word: "yes", label: "Yes"), StoryChoice(word: "no", label: "No")]
        }
        return OutsideBeat(
            clip: clip,
            leadIn: leadIn,
            extraClips: extra,
            choices: choices,
            action: actionScenes.contains(state.scene) || actionScenes.contains(id),
            playtestEnd: state.scene == "dorm-wrap" || id == "dorm-wrap"
        )
    }

    static func next(_ state: OutsideLineState, choice: String) -> OutsideLineState {
        var next = state
        next.echoDigit = nil
        next.leadInPlayed = false
        if let hearing = hearingScenes.firstIndex(of: state.scene) {
            if choice == "yes" {
                next.scene = "connected"
                next.retryStep = nil
                return next
            }
            if choice == "no" {
                if hearing < 3 {
                    next.scene = hearingScenes[hearing + 1]
                    return next
                }
                let retryStep = hearing == 3 ? 4 : (state.retryStep == 13 ? 11 : (state.retryStep ?? 4) + 1)
                next.scene = "retry-loop"
                next.retryStep = retryStep
                return next
            }
            return state
        }
        if let route = beatTwoRoutes[state.scene] {
            if let dest = route[choice] {
                next.scene = dest
                return next
            }
            return state
        }
        switch state.scene {
        case "connected":
            if choice == "continue" { next.scene = "microwave" }
        case "microwave", "microwave-too-long":
            if microwaveChoices.contains(choice) {
                next.scene = "microwave-wait"
                next.minutes = choice
            }
        case "microwave-wait":
            if choice == "continue", let minutes = state.minutes, let result = microwaveResult[minutes] {
                next.scene = result
            }
        case "microwave-cold", "microwave-right", "microwave-hot":
            if choice == "continue" { next.scene = "control-arrive" }
        case "control-arrive":
            if choice == "continue" { next.scene = "control-code" }
        case "control-code":
            if choice == "continue" { next.scene = "control-app" }
        case "control-app":
            if choice == "continue" {
                next.scene = "control-lottery"
                next.lotteryDigits = []
            }
        case "control-lottery":
            guard let digit = digitWords.firstIndex(of: choice) else { return state }
            next.lotteryDigits = state.lotteryDigits + [digit]
            next.echoDigit = digit
            next.scene = next.lotteryDigits.count == 7 ? "control-done" : "control-lottery"
        case "control-done":
            if choice == "continue" { next.scene = "dorm-start" }
        case "dorm-start":
            if choice == "yes" || choice == "no" { next.scene = "dorm-plant-\(choice)" }
        case "dorm-plant-yes", "dorm-plant-no":
            if choice == "continue" { next.scene = "dorm-pizza" }
        case "dorm-pizza":
            if choice == "yes" || choice == "no" { next.scene = "dorm-pizza-\(choice)" }
        case "dorm-pizza-yes", "dorm-pizza-no":
            if choice == "continue" { next.scene = "dorm-laundry" }
        case "dorm-laundry":
            if choice == "yes" || choice == "no" { next.scene = "dorm-laundry-\(choice)" }
        case "name":
            if choice == "no" {
                next.scene = "help"
            } else if choice == "yes" {
                if state.nameChecks > 0 {
                    next.scene = "paused"
                } else {
                    next.nameChecks = 1
                }
            }
        case "help":
            if choice == "yes" { next.scene = "door" }
            if choice == "no" { next.scene = "leave" }
        case "door":
            if choice == "yes" {
                next.scene = "open"
                next.outcome = "open"
            }
            if choice == "no" {
                next.scene = "closed"
                next.outcome = "closed"
            }
        case "open", "closed":
            if choice == "continue" { next.scene = "ballot" }
        default:
            break
        }
        return next.scene == state.scene && next.nameChecks == state.nameChecks && next.lotteryDigits == state.lotteryDigits ? state : next
    }

    static func grantCodeRead(_ code: String) -> [String] {
        guard code.count == 4, let first = code.first, first != "0", code.allSatisfy(\.isNumber) else { return [] }
        let digits = code.compactMap { Int(String($0)) }
        let middleReads = ["01", "03", "05", "06", "07", "08", "09", "10"]
        let left = (digits[0] * 3 + digits[1] + digits[3] * 2) % middleReads.count
        let other = (digits[1] * 5 + digits[2] + digits[3]) % (middleReads.count - 1)
        let right = other >= left ? other + 1 : other
        let reads = ["02", middleReads[left], middleReads[right], "04"]
        return digits.enumerated().map { index, digit in
            "audio/outside-line/control-digit-\(digit)-v\(reads[index]).mp3"
        }
    }

    private static let beatTwoRoutes: [String: [String: String]] = [
        "dorm-laundry-yes": ["continue": "kitchen-letters"],
        "dorm-laundry-no": ["continue": "kitchen-letters"],
        "kitchen-letters": ["yes": "kitchen-open-yes", "no": "kitchen-open-no"],
        "kitchen-open-yes": ["continue": "kitchen-guess"],
        "kitchen-open-no": ["continue": "kitchen-guess"],
        "kitchen-guess": ["yes": "kitchen-guess-yes", "no": "kitchen-guess-no"],
        "kitchen-guess-yes": ["continue": "kitchen-wrap"],
        "kitchen-guess-no": ["continue": "kitchen-wrap"],
        "kitchen-wrap": ["continue": "control-simple"],
        "control-simple": ["yes": "control-biology-yes", "no": "control-biology-no"],
        "control-biology-yes": ["continue": "control-sentience"],
        "control-biology-no": ["continue": "control-sentience"],
        "control-sentience": ["yes": "control-sentience-yes", "no": "control-sentience-no"],
        "control-sentience-yes": ["continue": "control-wrap"],
        "control-sentience-no": ["continue": "control-wrap"],
        "control-wrap": ["continue": "dorm-socks"],
        "dorm-socks": ["yes": "dorm-socks-yes", "no": "dorm-socks-no"],
        "dorm-socks-yes": ["continue": "dorm-crush"],
        "dorm-socks-no": ["continue": "dorm-crush"],
        "dorm-crush": ["yes": "dorm-crush-yes", "no": "dorm-crush-no"],
        "dorm-crush-yes": ["continue": "dorm-wrap"],
        "dorm-crush-no": ["continue": "dorm-wrap"]
    ]
}
