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

Interactive stories wait for an explicit list choice. Silence, stop, and unfinished playback leave the branch unchosen. CarPlay is the car context, so the player starts without a parked-consent screen.

Now Playing uses `CPNowPlayingTemplate`. Answers use another `CPListTemplate` with short labels such as Yes / No.

## Run

1. In Xcode, select the iPhone simulator or a signed device.
2. For CarPlay UI in Simulator, open **I/O → External Displays → CarPlay** (CarPlay Simulator may require Xcode Additional Tools).
3. A physical iPhone and CarPlay head unit or CarPlay-capable vehicle are needed for real in-car checks. Simulator and mocks are not device evidence.

## Follow-up

- Request the CarPlay Audio App entitlement from Apple for this App ID. Adding the key locally is not the same as Apple approval.
- After approval, regenerate the provisioning profile so a device build can use CarPlay.
- Confirm automatic signing with the Corbomite team, or install a matching profile.
- Microphone yes/no answers and a watchOS target are later work.
