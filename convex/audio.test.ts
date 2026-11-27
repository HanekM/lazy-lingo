import { expect, test } from "vitest";
import { spokenText, ssml } from "./audio";

test("SSML uses the voice's locale and escapes the text", () => {
  expect(ssml("câine", "ro-RO-AlinaNeural")).toBe(
    '<speak version="1.0" xml:lang="ro-RO"><voice name="ro-RO-AlinaNeural"><prosody rate="-10%">câine</prosody></voice></speak>',
  );
  expect(ssml("rock & roll <3", "en-US-JennyNeural")).toContain("rock &amp; roll &lt;3");
});

test("article is spoken with the noun", () => {
  expect(spokenText({ term: "Hund", article: "der" })).toBe("der Hund");
  expect(spokenText({ term: "câine" })).toBe("câine");
});
