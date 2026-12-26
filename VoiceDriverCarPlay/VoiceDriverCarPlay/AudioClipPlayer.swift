import AVFoundation
import Foundation

@MainActor
final class AudioClipPlayer: NSObject, AVAudioPlayerDelegate {
    private var player: AVAudioPlayer?
    private var continuation: CheckedContinuation<Bool, Never>?

    func prepareSession() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(
            .playAndRecord,
            mode: .spokenAudio,
            options: [.defaultToSpeaker, .allowBluetooth]
        )
        try? session.setActive(true)
    }

    func play(url: URL) async -> Bool {
        stop()
        prepareSession()
        do {
            let player = try AVAudioPlayer(contentsOf: url)
            player.delegate = self
            player.prepareToPlay()
            self.player = player
            return await withCheckedContinuation { continuation in
                self.continuation = continuation
                if !player.play() {
                    finish(false)
                }
            }
        } catch {
            return false
        }
    }

    func pause() {
        player?.pause()
    }

    func resume() {
        player?.play()
    }

    var isPlaying: Bool {
        player?.isPlaying == true
    }

    func stop() {
        player?.stop()
        player = nil
        finish(false)
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        Task { @MainActor in
            self.finish(flag)
        }
    }

    nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        Task { @MainActor in
            self.finish(false)
        }
    }

    private func finish(_ completed: Bool) {
        guard let continuation else { return }
        self.continuation = nil
        continuation.resume(returning: completed)
    }
}
