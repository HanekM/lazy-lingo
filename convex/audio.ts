import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation } from "./_generated/server";
import { lang, LANGUAGES } from "./lib/languages";

// Azure's free tier allows ~20 synthesis requests a minute, so bulk work is spaced out.
export const SPACING_MS = 3500;
const MAX_ATTEMPTS = 3;

const escapeXml = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** SSML for one word, read slightly slower than normal for learners. */
export function ssml(text: string, voice: string) {
  const locale = voice.split("-").slice(0, 2).join("-");
  return `<speak version="1.0" xml:lang="${locale}"><voice name="${voice}"><prosody rate="-10%">${escapeXml(text)}</prosody></voice></speak>`;
}

/** What gets spoken: the article with the noun ("der Hund"), as the app shows it. */
export const spokenText = (w: { term: string; article?: string }) => (w.article ? `${w.article} ${w.term}` : w.term);

declare const process: { env: Record<string, string | undefined> }; // Convex deployment env vars

function azure() {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  return key && region ? { key, region } : null;
}

export const fetchPronunciation = internalAction({
  args: { wordId: v.id("words"), text: v.string(), lang: v.string(), attempt: v.optional(v.number()) },
  handler: async (ctx, { wordId, text, lang: code, attempt = 1 }) => {
    const az = azure();
    const voice = lang(code).voice;
    if (!az) return console.warn("AZURE_SPEECH_KEY / AZURE_SPEECH_REGION not set; the app uses device speech");
    if (!voice) return; // no neural voice for this language: the app uses device speech

    const res = await fetch(`https://${az.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": az.key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "lazylingo",
      },
      body: ssml(text, voice),
    }).catch(() => null);

    if (!res?.ok) {
      const status = res?.status ?? 0;
      // Rate limit, server hiccup or network error: back off and try again later.
      if ((status === 0 || status === 429 || status >= 500) && attempt < MAX_ATTEMPTS) {
        await ctx.scheduler.runAfter(60_000 * attempt, internal.audio.fetchPronunciation, { wordId, text, lang: code, attempt: attempt + 1 });
      } else {
        console.error(`Azure TTS failed for "${text}" (${voice}): ${status} ${res ? await res.text() : "network error"}`);
      }
      return;
    }
    const audioId = await ctx.storage.store(await res.blob());
    await ctx.runMutation(internal.words.setAudio, { wordId, audioId });
  },
});

/** One-off: regenerate pronunciation for every word. Run with `npx convex run audio:regenerateAll`. */
export const regenerateAll = internalMutation({
  args: {},
  handler: async (ctx) => {
    const words = await ctx.db.query("words").collect();
    for (const [i, w] of words.entries()) {
      const course = await ctx.db.get(w.courseId);
      if (!course) continue;
      await ctx.scheduler.runAfter(i * SPACING_MS, internal.audio.fetchPronunciation, { wordId: w._id, text: spokenText(w), lang: course.learn });
    }
    return `Scheduled ${words.length} words, done in about ${Math.ceil((words.length * SPACING_MS) / 60_000)} min`;
  },
});

/** Checks that every configured voice exists in the Azure region. Run with `npx convex run audio:checkVoices`. */
export const checkVoices = internalAction({
  args: {},
  handler: async () => {
    const az = azure();
    if (!az) return "AZURE_SPEECH_KEY / AZURE_SPEECH_REGION not set";
    const res = await fetch(`https://${az.region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
      headers: { "Ocp-Apim-Subscription-Key": az.key },
    });
    if (!res.ok) return `Azure voices list failed: ${res.status} ${await res.text()}`;
    const available = new Set(((await res.json()) as { ShortName: string }[]).map((x) => x.ShortName));
    const configured = LANGUAGES.filter((l) => l.voice);
    const missing = configured.filter((l) => !available.has(l.voice!)).map((l) => `${l.code}: ${l.voice}`);
    return missing.length ? `Missing voices: ${missing.join(", ")}` : `All ${configured.length} voices available`;
  },
});
