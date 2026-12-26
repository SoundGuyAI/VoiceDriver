import CarPlay
import Combine
import UIKit

@MainActor
final class CarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate {
    private var interfaceController: CPInterfaceController?
    private var cancellables = Set<AnyCancellable>()
    private var storiesTemplate: CPListTemplate?
    private var choiceTemplate: CPListTemplate?
    private var refreshing = false
    private var refreshQueued = false

    func templateApplicationScene(
        _ templateApplicationScene: CPTemplateApplicationScene,
        didConnect interfaceController: CPInterfaceController
    ) {
        self.interfaceController = interfaceController
        StorySession.shared.setCarPlayConnected(true)
        CPNowPlayingTemplate.shared.isUpNextButtonEnabled = false
        CPNowPlayingTemplate.shared.isAlbumArtistButtonEnabled = false
        let template = makeStoriesTemplate()
        storiesTemplate = template
        interfaceController.setRootTemplate(template, animated: false) { _, _ in }
        observeSession()
        refreshCarPlay()
    }

    func templateApplicationScene(
        _ templateApplicationScene: CPTemplateApplicationScene,
        didDisconnectInterfaceController interfaceController: CPInterfaceController
    ) {
        cancellables.removeAll()
        self.interfaceController = nil
        storiesTemplate = nil
        choiceTemplate = nil
        refreshing = false
        refreshQueued = false
        StorySession.shared.setCarPlayConnected(false)
    }

    private func observeSession() {
        cancellables.removeAll()
        StorySession.shared.objectWillChange
            .receive(on: DispatchQueue.main)
            .sink { [weak self] _ in
                DispatchQueue.main.async { self?.refreshCarPlay() }
            }
            .store(in: &cancellables)
    }

    private func makeStoriesTemplate() -> CPListTemplate {
        let items = StoryCatalog.stories.map { story in
            let item = CPListItem(text: story.title, detailText: nil)
            item.handler = { _, completion in
                Task { @MainActor in
                    StorySession.shared.start(story)
                    completion()
                }
            }
            return item
        }
        return CPListTemplate(title: "Stories", sections: [CPListSection(items: items)])
    }

    private func makeChoiceTemplate() -> CPListTemplate {
        let items = StorySession.shared.choices.map { choice in
            let item = CPListItem(text: choice.label, detailText: nil)
            item.handler = { _, completion in
                Task { @MainActor in
                    StorySession.shared.choose(choice.word)
                    completion()
                }
            }
            return item
        }
        let stop = CPListItem(text: "Stop", detailText: nil)
        stop.handler = { _, completion in
            Task { @MainActor in
                StorySession.shared.stop()
                completion()
            }
        }
        let visible = Array((items + [stop]).prefix(Int(CPListTemplate.maximumItemCount)))
        return CPListTemplate(title: StorySession.shared.selectedStory.title, sections: [CPListSection(items: visible)])
    }

    private func refreshCarPlay() {
        guard let interfaceController else { return }
        if refreshing {
            refreshQueued = true
            return
        }
        refreshing = true
        let session = StorySession.shared
        updatePlayingIndicators()

        switch session.phase {
        case .idle, .finished:
            choiceTemplate = nil
            if interfaceController.topTemplate !== storiesTemplate {
                interfaceController.popToRootTemplate(animated: true) { [weak self] _, _ in
                    self?.finishRefresh()
                }
            } else {
                finishRefresh()
            }
        case .playing:
            choiceTemplate = nil
            if interfaceController.topTemplate is CPNowPlayingTemplate {
                finishRefresh()
                return
            }
            if interfaceController.templates.contains(where: { $0 is CPNowPlayingTemplate }) {
                interfaceController.pop(to: CPNowPlayingTemplate.shared, animated: true) { [weak self] _, _ in
                    self?.finishRefresh()
                }
            } else {
                interfaceController.pushTemplate(CPNowPlayingTemplate.shared, animated: true) { [weak self] _, _ in
                    self?.finishRefresh()
                }
            }
        case .awaitingChoice:
            if interfaceController.topTemplate === choiceTemplate {
                finishRefresh()
                return
            }
            let template = makeChoiceTemplate()
            choiceTemplate = template
            if interfaceController.topTemplate is CPListTemplate, interfaceController.topTemplate !== storiesTemplate {
                interfaceController.popTemplate(animated: false) { [weak self] _, _ in
                    self?.interfaceController?.pushTemplate(template, animated: true) { [weak self] _, _ in
                        self?.finishRefresh()
                    }
                }
            } else {
                interfaceController.pushTemplate(template, animated: true) { [weak self] _, _ in
                    self?.finishRefresh()
                }
            }
        }
    }

    private func finishRefresh() {
        refreshing = false
        if refreshQueued {
            refreshQueued = false
            refreshCarPlay()
        }
    }

    private func updatePlayingIndicators() {
        guard let items = storiesTemplate?.sections.first?.items as? [CPListItem] else { return }
        for (index, story) in StoryCatalog.stories.enumerated() where index < items.count {
            items[index].isPlaying = StorySession.shared.isActive && StorySession.shared.selectedStory == story
        }
    }
}
