# VoiceDriver CarPlay

iPhone + CarPlay story player for the existing VoiceDriver stories. This target is an audio CarPlay app: choose a story from a short list, then listen.

watchOS is a future target and is not included yet.

## Open

```sh
open VoiceDriverCarPlay/VoiceDriverCarPlay.xcodeproj
```

The Xcode project uses:

- Team: Corbomite LTD (`S66ARU24TC`)
- Bundle ID: `com.corbomite.VoiceDriverCarPlay`
- CarPlay audio entitlement: `com.apple.developer.carplay-audio`

## Stories

The CarPlay root is a `CPListTemplate` with the same four stories as the web selector:

- Cypher Lab
- Wall Tones
- Outside Line
- Lantern Below

Playback copies recordings from `../public/audio` at build time and reads `story.json` plus `cypher-full.json`. Imported Cypher files are not modified.

On the iPhone screen and on CarPlay, interactive stories listen after each question clip. Only the current answer words are accepted. Silence, denial, timeout, stop, and leaving the foreground leave the branch unchosen, and the answer buttons stay available. CarPlay keeps listening while the car interface is connected, even if the iPhone screen is inactive. Speech recognition needs a physical iPhone; the simulator cannot prove it.

Now Playing uses `CPNowPlayingTemplate`. Answers use another `CPListTemplate` with short labels such as Yes / No.

## Run

1. In Xcode, select the iPhone simulator or a signed device.
2. For CarPlay UI in Simulator, open **I/O → External Displays → CarPlay** (CarPlay Simulator may require Xcode Additional Tools).
3. A physical iPhone and CarPlay head unit or CarPlay-capable vehicle are needed for real in-car checks. Simulator and mocks are not device evidence.

## Follow-up

- Request the CarPlay Audio App entitlement from Apple for this App ID. Adding the key locally is not the same as Apple approval.
- After approval, regenerate the provisioning profile so a device build can use CarPlay.
- Confirm automatic signing with the Corbomite team, or install a matching profile.
- WatchOS remains a later target.
- Physical iPhone speech checks are still required after install. Simulator playback is not speech-recognition evidence.
