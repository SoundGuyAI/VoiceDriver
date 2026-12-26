import CarPlay
import Combine
import UIKit

@MainActor
final class CarPlaySceneDelegate: UIResponder, CPTemplateApplicationSceneDelegate {
    private var interfaceController: CPInterfaceController?
    private var cancellables = Set<AnyCancellable>()
    private var storiesTemplate: CPListTemplate?
    private var choiceTemplate: CPListTemplate?

    func templateApplicationScene(
        _ templateApplicationScene: CPTemplateApplicationScene,
        didConnect interfaceController: CPInterfaceController
    ) {
        self.interfaceController = interfaceController
        CPNowPlayingTemplate.shared.isUpNextButtonEnabled = false
        CPNowPlayingTemplate.shared.isAlbumArtistButtonEnabled = false
        let template = makeStoriesTemplate()
        storiesTemplate = template
        interfaceController.setRootTemplate(template, animated: false, completion: nil)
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
        let session = StorySession.shared
        updatePlayingIndicators()

        switch session.phase {
        case .idle, .finished:
            choiceTemplate = nil
            if interfaceController.topTemplate !== storiesTemplate {
                interfaceController.popToRootTemplate(animated: true, completion: nil)
            }
        case .playing:
            choiceTemplate = nil
            if interfaceController.topTemplate is CPNowPlayingTemplate {
                return
            }
            if interfaceController.templates.contains(where: { $0 is CPNowPlayingTemplate }) {
                interfaceController.pop(to: CPNowPlayingTemplate.shared, animated: true, completion: nil)
            } else {
                interfaceController.pushTemplate(CPNowPlayingTemplate.shared, animated: true, completion: nil)
            }
        case .awaitingChoice:
            let template = makeChoiceTemplate()
            choiceTemplate = template
            if interfaceController.topTemplate === choiceTemplate {
                return
            }
            if interfaceController.topTemplate is CPListTemplate, interfaceController.topTemplate !== storiesTemplate {
                interfaceController.popTemplate(animated: false) { [weak self] _, _ in
                    self?.interfaceController?.pushTemplate(template, animated: true, completion: nil)
                }
            } else {
                interfaceController.pushTemplate(template, animated: true, completion: nil)
            }
        }
    }

    private func updatePlayingIndicators() {
        guard let items = storiesTemplate?.sections.first?.items as? [CPListItem] else { return }
        for (index, story) in StoryCatalog.stories.enumerated() where index < items.count {
            items[index].isPlaying = StorySession.shared.isActive && StorySession.shared.selectedStory == story
        }
    }
}
