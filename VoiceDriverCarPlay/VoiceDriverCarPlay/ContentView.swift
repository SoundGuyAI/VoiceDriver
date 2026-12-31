import SwiftUI

struct ContentView: View {
    @ObservedObject private var session = StorySession.shared

    var body: some View {
        NavigationStack {
            if session.phase == .playing {
                playbackView
            } else {
                setupList
            }
        }
    }

    private var playbackView: some View {
        VStack(spacing: 24) {
            Spacer()
            Text(session.selectedStory.title)
                .font(.title2)
            Text(session.statusText)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
            Button("Skip") {
                session.skipCurrentClip()
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            Spacer()
        }
        .padding()
        .navigationTitle("VoiceDriver")
    }

    private var setupList: some View {
        List {
            Section("Stories") {
                ForEach(StoryCatalog.stories) { story in
                    Button {
                        session.select(story)
                    } label: {
                        HStack {
                            Text(story.title)
                                .foregroundStyle(.primary)
                            Spacer()
                            if session.selectedStory == story {
                                Image(systemName: "checkmark")
                            }
                        }
                    }
                    .disabled(session.isActive)
                }
            }

            if session.selectedStory.usesCypherVoice {
                Section("Voice") {
                    Picker("Voice", selection: Binding(
                        get: { session.voice },
                        set: { session.selectVoice($0) }
                    )) {
                        ForEach(CypherVoice.allCases) { voice in
                            Text(voice.title).tag(voice)
                        }
                    }
                    .pickerStyle(.segmented)
                    .disabled(session.isActive)
                }
            }

            Section {
                Text(session.statusText)
                    .foregroundStyle(.secondary)
                if session.isActive {
                    Button("Stop", role: .destructive) {
                        session.stop()
                    }
                } else {
                    Button("Play") {
                        session.startSelected()
                    }
                }
            }

            if session.phase == .awaitingChoice {
                Section("Answer") {
                    ForEach(session.choices) { choice in
                        Button(choice.label) {
                            session.choose(choice.word)
                        }
                    }
                }
            }
        }
        .navigationTitle("VoiceDriver")
    }
}
