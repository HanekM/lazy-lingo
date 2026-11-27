// Sound effects + haptics for answers. Always paired with a visual; haptics fire in the same frame as the sound.
import { createAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";

const SOURCES = {
  correct: require("../../assets/sounds/correct.wav"),
  wrong: require("../../assets/sounds/wrong.wav"),
  complete: require("../../assets/sounds/complete.wav"),
  tap: require("../../assets/sounds/tap.wav"),
};
type Sound = keyof typeof SOURCES;

const players = Object.fromEntries(Object.entries(SOURCES).map(([k, src]) => [k, createAudioPlayer(src)])) as Record<
  Sound,
  ReturnType<typeof createAudioPlayer>
>;

const KEY = "sfx_enabled";
let enabled = true;
SecureStore.getItemAsync(KEY)
  .then((v) => (enabled = v !== "off"))
  .catch(() => {});

export const soundsEnabled = () => enabled;
export function setSoundsEnabled(on: boolean) {
  enabled = on;
  SecureStore.setItemAsync(KEY, on ? "on" : "off").catch(() => {});
}

function play(name: Sound) {
  if (!enabled) return;
  const p = players[name];
  p.seekTo(0).catch(() => {});
  p.play();
}

export const sfx = {
  correct() {
    play("correct");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  wrong() {
    play("wrong");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  },
  complete() {
    play("complete");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  tap() {
    play("tap");
    Haptics.selectionAsync().catch(() => {});
  },
  /** A wrong letter tile: a nudge, not the full "wrong answer" sound. */
  nudge() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
};
