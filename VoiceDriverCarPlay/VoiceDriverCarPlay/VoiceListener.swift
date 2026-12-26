import AVFoundation
import Foundation
import Speech

@MainActor
final class VoiceListener {
    private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var generation = 0
    private var tapInstalled = false

    static func requestAccess() async -> Bool {
        let microphone = await withCheckedContinuation { continuation in
            AVAudioSession.sharedInstance().requestRecordPermission { granted in
                continuation.resume(returning: granted)
            }
        }
        guard microphone else { return false }

        let speech = await withCheckedContinuation { continuation in
            SFSpeechRecognizer.requestAuthorization { status in
                continuation.resume(returning: status)
            }
        }
        return speech == .authorized
    }

    func start(
        allowed: [String],
        preferOnDevice: Bool,
        onWord: @escaping (String) -> Void,
        onEnded: @escaping (String?) -> Void
    ) async {
        stop()
        generation += 1
        let current = generation

        guard let recognizer, recognizer.isAvailable else {
            onEnded("Speech recognition is unavailable.")
            return
        }

        let input = engine.inputNode
        var format = input.outputFormat(forBus: 0)
        if format.sampleRate <= 0 || format.channelCount <= 0 {
            format = input.inputFormat(forBus: 0)
        }
        guard format.sampleRate > 0, format.channelCount > 0 else {
            onEnded("No microphone is available.")
            return
        }

        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        request.taskHint = .confirmation
        if preferOnDevice, recognizer.supportsOnDeviceRecognition {
            request.requiresOnDeviceRecognition = true
        }
        self.request = request

        input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            request.append(buffer)
        }
        tapInstalled = true

        engine.prepare()
        do {
            try engine.start()
        } catch {
            stop()
            onEnded("Microphone did not start.")
            return
        }

        task = recognizer.recognitionTask(with: request) { [weak self] result, error in
            Task { @MainActor in
                guard let self, current == self.generation else { return }
                if let result {
                    let transcript = result.bestTranscription.formattedString
                    if let word = SpokenCommand.parse(transcript, allowed: allowed) {
                        self.stop()
                        onWord(word)
                        return
                    }
                    if result.isFinal {
                        self.stop()
                        onEnded(nil)
                    }
                    return
                }
                if let error {
                    let nsError = error as NSError
                    if nsError.domain == "kAFAssistantErrorDomain", nsError.code == 216 || nsError.code == 203 {
                        return
                    }
                    if nsError.domain == "kAFAssistantErrorDomain", nsError.code == 1110 {
                        self.stop()
                        onEnded(nil)
                        return
                    }
                    self.stop()
                    onEnded(error.localizedDescription)
                }
            }
        }
    }

    func stop() {
        generation += 1
        if engine.isRunning {
            engine.stop()
        }
        if tapInstalled {
            engine.inputNode.removeTap(onBus: 0)
            tapInstalled = false
        }
        request?.endAudio()
        task?.cancel()
        request = nil
        task = nil
        engine.reset()
    }
}
