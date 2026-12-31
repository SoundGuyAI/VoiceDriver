import Foundation

enum SpokenCommand {
    private static let digits = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]

    static func parse(_ text: String, allowed: [String]) -> String? {
        let cleaned = text
            .lowercased()
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: #"[.!?,]+$"#, with: "", options: .regularExpression)
        if let whole = matchToken(cleaned, allowed: allowed) {
            return whole
        }

        let tokens = cleaned
            .split { !$0.isLetter && !$0.isNumber }
            .map(String.init)
        var hits: [String] = []
        for token in tokens {
            if let word = matchToken(token, allowed: allowed), !hits.contains(word) {
                hits.append(word)
            }
        }
        return hits.count == 1 ? hits[0] : nil
    }

    private static func matchToken(_ token: String, allowed: [String]) -> String? {
        if allowed.contains("long-number"), isLongNumber(token) {
            return "long-number"
        }
        let command: String
        if token.count == 1, let value = Int(token), digits.indices.contains(value) {
            command = digits[value]
        } else {
            command = token
        }
        return allowed.contains(command) ? command : nil
    }

    private static func isLongNumber(_ word: String) -> Bool {
        if word.range(of: #"^[1-9]\d+$"#, options: .regularExpression) != nil {
            return true
        }
        return word.range(
            of: #"^(?:ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ](?:one|two|three|four|five|six|seven|eight|nine))?)$"#,
            options: .regularExpression
        ) != nil
    }
}
