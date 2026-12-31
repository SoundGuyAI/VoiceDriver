import Foundation
import MediaPlayer
import UIKit

@MainActor
final class StorySession: ObservableObject {
    static let shared = StorySession()

    @Published var selectedStory: StoryID = .lab
    @Published var voice: CypherVoice = .female
    @Published var phase: StoryPhase = .idle
    @Published var choices: [StoryChoice] = []
    @Published var statusText = "Choose a story"

    private let player = AudioClipPlayer()
    private let listener = VoiceListener()
    private var token = 0
    private var lab = LabStoryEngine()
    private var dungeon = DungeonEngine.start()
    private var outside = OutsideLineEngine.start()
    private var pausedByUser = false
    private var phoneListeningEnabled = false
    private var carPlayConnected = false
    private var speechAuthorized = false
    private var listenTimeout: Task<Void, Never>?
    private var listenRestart: Task<Void, Never>?
    private var listenDeadline: Date?

    private var listeningEnabled: Bool {
        phoneListeningEnabled || carPlayConnected
    }

    private init() {
        configureRemoteCommands()
        NotificationCenter.default.addObserver(
            forName: UIApplication.willResignActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                guard let self, !self.carPlayConnected else { return }
                self.pauseListeningWithoutChoosing("Paused when the app left the foreground.")
            }
        }
    }

    var isActive: Bool {
        phase == .playing || phase == .awaitingChoice
    }

    func enablePhoneListening() {
        phoneListeningEnabled = true
    }

    func setCarPlayConnected(_ connected: Bool) {
        carPlayConnected = connected
        if connected {
            phoneListeningEnabled = true
        } else if phase == .awaitingChoice {
            pauseListeningWithoutChoosing("CarPlay disconnected. No answer was chosen.")
        }
    }

    func select(_ story: StoryID) {
        guard !isActive else { return }
        selectedStory = story
        statusText = story.title
    }

    func selectVoice(_ voice: CypherVoice) {
        guard !isActive else { return }
        self.voice = voice
    }

    func startSelected() {
        start(selectedStory)
    }

    func start(_ story: StoryID) {
        stop(resetStatus: false)
        selectedStory = story
        player.prepareSession()
        pausedByUser = false
        token += 1
        let current = token
        phase = .playing
        choices = []
        statusText = story.title
        publishNowPlaying(rate: 1)
        Task { await self.begin(story, token: current) }
    }

    func choose(_ word: String) {
        guard phase == .awaitingChoice else { return }
        cancelListening()
        let current = token
        phase = .playing
        choices = []
        publishNowPlaying(rate: 1)
        Task { await self.continueAfterChoice(word, token: current) }
    }

    func skipCurrentClip() {
        guard phase == .playing else { return }
        pausedByUser = false
        player.skip()
    }

    func togglePause() {
        guard phase == .playing else { return }
        if player.isPlaying {
            player.pause()
            pausedByUser = true
            publishNowPlaying(rate: 0)
        } else if pausedByUser {
            player.resume()
            pausedByUser = false
            publishNowPlaying(rate: 1)
        }
    }

    func stop(resetStatus: Bool = true) {
        token += 1
        cancelListening()
        player.stop()
        pausedByUser = false
        phase = .idle
        choices = []
        if resetStatus {
            statusText = selectedStory.title
        }
        publishNowPlaying(rate: 0)
    }

    private func begin(_ story: StoryID, token current: Int) async {
        if listeningEnabled, story != .full {
            speechAuthorized = await VoiceListener.requestAccess()
            guard current == token else { return }
            if !speechAuthorized {
                statusText = "Microphone or speech permission denied. Answers stay on the buttons."
            }
        } else {
            speechAuthorized = false
        }
        await run(story, token: current)
    }

    private func run(_ story: StoryID, token current: Int) async {
        switch story {
        case .lab:
            lab.reset()
            await playLab(token: current)
        case .full:
            await playWallTones(token: current)
        case .outside:
            outside = OutsideLineEngine.start()
            await playOutside(token: current)
        case .dungeon:
            dungeon = DungeonEngine.start()
            await playDungeon(token: current)
        }
    }

    private func continueAfterChoice(_ word: String, token current: Int) async {
        guard current == token else { return }
        switch selectedStory {
        case .lab:
            guard let step = lab.answer(word) else {
                await waitForChoice(yesNoChoices, token: current)
                return
            }
            if let response = step.response {
                guard await playClip(lab.clipPath(voice: voice, clip: response), token: current) else { return }
            }
            if step.next == "end" {
                guard await playClip(lab.clipPath(voice: voice, clip: "end"), token: current) else { return }
                finishIfCurrent(current)
                return
            }
            await playLab(token: current)
        case .full:
            break
        case .outside:
            let next = OutsideLineEngine.next(outside, choice: word)
            guard next != outside else {
                await waitForChoice(OutsideLineEngine.beat(for: outside).choices, token: current)
                return
            }
            outside = next
            await playOutside(token: current)
        case .dungeon:
            let next = DungeonEngine.answer(dungeon, word: word)
            guard next != dungeon else {
                await waitForChoice(DungeonEngine.choices(for: dungeon), token: current)
                return
            }
            dungeon = next
            await playDungeon(token: current)
        }
    }

    private func playLab(token current: Int) async {
        guard await playClip(lab.clipPath(voice: voice, clip: lab.node), token: current) else { return }
        await waitForChoice(yesNoChoices, token: current)
    }

    private func playWallTones(token current: Int) async {
        do {
            let transmissions = try WallTonesEngine.loadTransmissions()
            for (index, transmission) in transmissions.enumerated() {
                for line in transmission {
                    guard let path = WallTonesEngine.clipPath(for: line, voice: voice) else { continue }
                    guard await playClip(path, token: current) else { return }
                }
                if index < transmissions.count - 1 {
                    guard await gap(WallTonesEngine.gapMilliseconds(after: transmission), token: current) else { return }
                }
            }
            finishIfCurrent(current)
        } catch {
            fail("Story audio is missing", token: current)
        }
    }

    private func playOutside(token current: Int) async {
        let beat = OutsideLineEngine.beat(for: outside)
        if let leadIn = beat.leadIn, !outside.leadInPlayed {
            guard await playClip(leadIn, token: current) else { return }
            outside.leadInPlayed = true
        }
        if let clip = beat.clip {
            guard await playClip(clip, token: current) else { return }
        }
        for extra in beat.extraClips {
            guard await playClip(extra, token: current) else { return }
        }
        if beat.action {
            guard await gap(550, token: current) else { return }
            outside = OutsideLineEngine.next(outside, choice: "continue")
            await playOutside(token: current)
            return
        }
        if !beat.choices.isEmpty {
            await waitForChoice(beat.choices, token: current)
            return
        }
        finishIfCurrent(current)
    }

    private func playDungeon(token current: Int) async {
        guard await playClip(DungeonEngine.clipPath(for: dungeon), token: current) else { return }
        let options = DungeonEngine.choices(for: dungeon)
        if options.isEmpty {
            finishIfCurrent(current)
        } else {
            await waitForChoice(options, token: current)
        }
    }

    private func waitForChoice(_ options: [StoryChoice], token current: Int) async {
        guard current == token else { return }
        cancelListening()
        phase = .awaitingChoice
        choices = options
        publishNowPlaying(rate: 0)
        guard listeningEnabled, speechAuthorized, !options.isEmpty else {
            statusText = selectedStory.title
            return
        }
        statusText = "Listening for \(spokenList(options))"
        listenDeadline = Date().addingTimeInterval(12)
        try? await Task.sleep(nanoseconds: 500_000_000)
        guard current == token, phase == .awaitingChoice else { return }
        guard await player.prepareForRecording() else {
            pauseListeningWithoutChoosing("Microphone is not ready. Use the answer buttons.")
            return
        }
        guard current == token, phase == .awaitingChoice else { return }
        await startListening(options, token: current)
        listenTimeout = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 12_000_000_000)
            await MainActor.run {
                self?.timeoutListening(token: current)
            }
        }
    }

    private func startListening(_ options: [StoryChoice], token current: Int) async {
        let allowed = options.map(\.word)
        await listener.start(allowed: allowed, preferOnDevice: !carPlayConnected) { [weak self] word in
            guard let self, current == self.token, self.phase == .awaitingChoice else { return }
            guard self.choices.contains(where: { $0.word == word }) else { return }
            self.choose(word)
        } onEnded: { [weak self] message in
            guard let self, current == self.token, self.phase == .awaitingChoice else { return }
            if let message {
                self.pauseListeningWithoutChoosing(message)
                return
            }
            self.restartListeningIfOpen(options, token: current)
        }
    }

    private func restartListeningIfOpen(_ options: [StoryChoice], token current: Int) {
        guard current == token, phase == .awaitingChoice else { return }
        if let listenDeadline, Date() >= listenDeadline {
            timeoutListening(token: current)
            return
        }
        listenRestart?.cancel()
        listenRestart = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 300_000_000)
            await MainActor.run {
                guard let self, current == self.token, self.phase == .awaitingChoice else { return }
                Task { await self.startListening(options, token: current) }
            }
        }
    }

    private func timeoutListening(token current: Int) {
        guard current == token, phase == .awaitingChoice else { return }
        pauseListeningWithoutChoosing("No answer heard. Tap an answer.")
    }

    private func pauseListeningWithoutChoosing(_ message: String) {
        guard phase == .awaitingChoice else {
            cancelListening()
            return
        }
        cancelListening()
        statusText = message
    }

    private func cancelListening() {
        listenTimeout?.cancel()
        listenRestart?.cancel()
        listenTimeout = nil
        listenRestart = nil
        listenDeadline = nil
        listener.stop()
    }

    private func spokenList(_ options: [StoryChoice]) -> String {
        let labels = options.map(\.label)
        if labels.count == 1 { return labels[0] }
        if labels.count == 2 { return "\(labels[0]) or \(labels[1])" }
        return labels.dropLast().joined(separator: ", ") + ", or \(labels.last ?? "")"
    }

    private func playClip(_ path: String, token current: Int) async -> Bool {
        guard current == token else { return false }
        cancelListening()
        guard let url = StoryCatalog.audioURL(path) else {
            fail("Story audio is missing", token: current)
            return false
        }
        phase = .playing
        publishNowPlaying(rate: 1)
        let finished = await player.play(url: url)
        guard current == token else { return false }
        if !finished {
            if pausedByUser { return false }
            fail("Playback stopped", token: current)
            return false
        }
        return true
    }

    private func gap(_ milliseconds: UInt64, token current: Int) async -> Bool {
        try? await Task.sleep(nanoseconds: milliseconds * 1_000_000)
        return current == token && phase != .idle
    }

    private func finishIfCurrent(_ current: Int) {
        guard current == token else { return }
        cancelListening()
        phase = .finished
        choices = []
        statusText = selectedStory.title
        publishNowPlaying(rate: 0)
    }

    private func fail(_ message: String, token current: Int) {
        guard current == token else { return }
        cancelListening()
        player.stop()
        phase = .idle
        choices = []
        statusText = message
        publishNowPlaying(rate: 0)
    }

    private var yesNoChoices: [StoryChoice] {
        [StoryChoice(word: "yes", label: "Yes"), StoryChoice(word: "no", label: "No")]
    }

    private func configureRemoteCommands() {
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.togglePause() }
            return .success
        }
        center.pauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.togglePause() }
            return .success
        }
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.togglePause() }
            return .success
        }
        center.stopCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.stop() }
            return .success
        }
        center.nextTrackCommand.isEnabled = false
        center.previousTrackCommand.isEnabled = false
    }

    private func publishNowPlaying(rate: Double) {
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: selectedStory.title,
            MPMediaItemPropertyArtist: "VoiceDriver",
            MPNowPlayingInfoPropertyPlaybackRate: rate
        ]
        if phase == .idle {
            info = [:]
        }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info.isEmpty ? nil : info
    }
}
