import AVFoundation
import Foundation

@MainActor
final class AudioClipPlayer: NSObject, AVAudioPlayerDelegate {
    private var player: AVAudioPlayer?
    private var continuation: CheckedContinuation<Bool, Never>?

    func prepareSession() {
        configureSession()
    }

    func prepareForRecording() async -> Bool {
        configureSession()
        let session = AVAudioSession.sharedInstance()
        for _ in 0..<30 {
            if session.isInputAvailable, session.sampleRate > 0, session.inputNumberOfChannels > 0 {
                return true
            }
            try? await Task.sleep(nanoseconds: 50_000_000)
            configureSession()
        }
        return session.isInputAvailable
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

    func skip() {
        player?.stop()
        player = nil
        finish(true)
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

    private func configureSession() {
        let session = AVAudioSession.sharedInstance()
        let carPlayRoute = (session.currentRoute.outputs + session.currentRoute.inputs).contains {
            $0.portType == .carAudio
        }
        var options: AVAudioSession.CategoryOptions = [.allowBluetoothHFP]
        if !carPlayRoute {
            options.insert(.defaultToSpeaker)
        }
        try? session.setCategory(.playAndRecord, mode: .default, options: options)
        try? session.setActive(true)
    }

    private func finish(_ completed: Bool) {
        guard let continuation else { return }
        self.continuation = nil
        continuation.resume(returning: completed)
    }
}
