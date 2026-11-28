# LazyLingo

Vocabulary trainer for any pair of 54 languages. Expo (iOS/Android) + Convex.

On first sign-in you pick your own language (English by default) and the one to learn (German by default). Add more courses any time from the course switcher.

## Run it

```bash
npm install
npx expo start            # scan the QR code with Expo Go
```

`.env.local` points the app at the production Convex deployment; `.env` holds its deploy key. Deploy backend changes with `npx convex deploy`.

## Pronunciation (Azure neural voices)

Every word gets an MP3 made by an Azure neural voice (e.g. `ro-RO-AlinaNeural`) and stored in Convex. Languages without an Azure voice (Belarusian, Esperanto, Latin) use the phone's own speech.

```bash
npx convex env set AZURE_SPEECH_KEY <key>
npx convex env set AZURE_SPEECH_REGION <region>   # e.g. westeurope
npx convex run audio:checkVoices                    # all configured voices exist?
npx convex run audio:regenerateAll                  # re-voice every existing word (~3.5 s per word)
```

## Add words with AI (MCP)

1. In the app: **You** tab → **Create link** → **Copy link**.
2. Claude.ai: Settings → Connectors → Add custom connector → paste the URL.
   ChatGPT: Settings → Apps & Connectors → Developer mode → Create → paste the URL, authentication "No authentication".
3. Upload a page or photo: *"Add the nouns from this page to my Romanian course"*.

Tools: `list_courses`, `list_words`, `find_images`, `add_words`. Pictures must be reviewed: `find_images` returns candidate pictures as images the AI can see, and `add_words` accepts only an `imageId` from those candidates, or `noImage: true`. Words without a decision are rejected.

## How learning works

Each word has a level from 0 to 3. A lesson with at most 1 mistake on the word moves it up one level, 2 mistakes keep the level, 3 or more move it down one. Two good lessons make a word learned (the second one the next day); it is then reviewed after 7 days, then every 30 days. "Mark as not learned" resets a word to level 0.

## Development

```bash
npm test                  # progression, lesson helpers, SSML
npx tsc --noEmit
npm run sounds            # regenerate the UI sound effects in assets/sounds
```
