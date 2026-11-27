import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";
import { lang } from "@convex/lib/languages";

let player: AudioPlayer | null = null;
setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});

// Recorded pronunciation if we have one, otherwise on-device TTS in the language being learned.
export function speak(word: { term: string; audioUrl?: string | null }, langCode: string) {
  player?.remove();
  player = null;
  Speech.stop();
  if (word.audioUrl) {
    player = createAudioPlayer(word.audioUrl);
    player.play();
  } else {
    Speech.speak(word.term, { language: lang(langCode).tts });
  }
}
