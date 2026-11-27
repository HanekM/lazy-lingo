// Minimal stateless MCP server (Streamable HTTP, JSON responses only, no sessions/SSE).
// ponytail: auth is a secret token in the URL so Claude.ai and ChatGPT connectors work without OAuth; add OAuth if this ever gets more users.
import { ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction, type ActionCtx } from "./_generated/server";
import { searchOpenverse, UA } from "./images";
import { isLanguage, LANGUAGES } from "./lib/languages";

const PROTOCOL = "2025-06-18";
const CANDIDATES_PER_WORD = 4;
const MAX_REVIEW_WORDS = 8;

const codes = LANGUAGES.map((l) => l.code);
const langProps = {
  learn: { type: "string", enum: codes, description: "Code of the language being learned (the words), e.g. de, ro, fr." },
  native: { type: "string", enum: codes, description: "Code of the user's own language (the translations), e.g. en, uk. Use list_courses to see the user's pairs." },
};

const INSTRUCTIONS = `LazyLingo is the user's vocabulary trainer. To add words from something the user shares:
1. list_courses, then list_words for the pair, to skip words that already exist.
2. find_images for the new words (max ${MAX_REVIEW_WORDS} per call). LOOK at every candidate picture.
3. add_words. For each word pass the imageId of a candidate that clearly shows that word's meaning, or noImage: true when none does (or the word is abstract). Never guess an imageId.
To fix a word use update_word (pictures again via find_images). Use delete_words only after the user confirms which words to delete.`;

const TOOLS = [
  {
    name: "list_courses",
    description: "List the user's language courses (learn/native code pairs) with word counts. Call this first to find which pair to use.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_words",
    description: "List the words already in one course. Call this before add_words to avoid duplicates.",
    inputSchema: { type: "object", properties: langProps, required: ["learn", "native"] },
  },
  {
    name: "find_images",
    description: `Search pictures for up to ${MAX_REVIEW_WORDS} words. Returns ${CANDIDATES_PER_WORD} candidate pictures per word, each with an imageId. You MUST look at the pictures and pick, for each word, only one that clearly and unambiguously shows the word's meaning: not a related scene, a logo, text, a different sense of the word, or a poor photo. If none fits, call again with a better English query or use noImage in add_words.`,
    inputSchema: {
      type: "object",
      required: ["words"],
      properties: {
        words: {
          type: "array",
          maxItems: MAX_REVIEW_WORDS,
          items: {
            type: "object",
            required: ["term", "imageQuery"],
            properties: {
              term: { type: "string", description: "The word being learned (for your reference in the results)." },
              imageQuery: { type: "string", description: "Short, concrete ENGLISH search phrase, e.g. 'dog', 'red apple', 'kitchen knife'." },
            },
          },
        },
      },
    },
  },
  {
    name: "add_words",
    description:
      "Add words to the user's course for this language pair (the course is created if it doesn't exist). Duplicates (same term) are skipped. Every word needs either an imageId you picked after looking at find_images results, or noImage: true. Words without one are rejected. Pronunciation is generated automatically.",
    inputSchema: {
      type: "object",
      required: ["learn", "native", "words"],
      properties: {
        ...langProps,
        words: {
          type: "array",
          maxItems: 100,
          items: {
            type: "object",
            required: ["term", "translation"],
            properties: {
              term: { type: "string", description: "The word in the LEARN language, dictionary form, WITHOUT the article (German nouns capitalised)." },
              translation: { type: "string", description: "The word in the NATIVE language." },
              article: { type: "string", description: "Article for nouns where the language has one: German der/die/das, Romanian un/o, French le/la, Spanish el/la, etc. Omit otherwise." },
              gender: { type: "string", enum: ["m", "f", "n"], description: "Grammatical gender for nouns, if the language has it." },
              ipa: { type: "string", description: "IPA pronunciation, e.g. /ˈkɨ.ne/." },
              imageId: { type: "string", description: "imageId of the candidate from find_images that you checked shows this word." },
              noImage: { type: "boolean", description: "true when no candidate fits or the word can't be pictured." },
            },
          },
        },
      },
    },
  },
  {
    name: "update_word",
    description:
      "Edit one word in a course, found by its current term. Pass only the fields to change; null clears article, gender or ipa. To change the picture, call find_images first and pass the reviewed imageId; noImage: true removes the picture. Learning progress is kept; pronunciation is regenerated when the term or article changes.",
    inputSchema: {
      type: "object",
      required: ["learn", "native", "term"],
      properties: {
        ...langProps,
        term: { type: "string", description: "The word's current term, exactly as stored (see list_words)." },
        newTerm: { type: "string", description: "Corrected term, without the article." },
        translation: { type: "string" },
        article: { type: ["string", "null"] },
        gender: { type: ["string", "null"], enum: ["m", "f", "n", null] },
        ipa: { type: ["string", "null"] },
        imageId: { type: "string", description: "imageId from find_images that you checked shows this word." },
        noImage: { type: "boolean", description: "true removes the picture." },
      },
    },
  },
  {
    name: "delete_words",
    description: "Delete words from a course by term, with their progress. Destructive: confirm the exact list with the user before calling.",
    inputSchema: {
      type: "object",
      required: ["learn", "native", "terms"],
      properties: { ...langProps, terms: { type: "array", items: { type: "string" }, maxItems: 100 } },
    },
  },
];

type NewWord = { term: string; translation: string; article?: string; gender?: string; ipa?: string; imageId?: string; noImage?: boolean };
type Content = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function fetchImage(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": UA } }).catch(() => null);
  const mimeType = res?.headers.get("content-type")?.split(";")[0] ?? "";
  if (!res?.ok || !mimeType.startsWith("image/")) return null;
  return { data: toBase64(await res.arrayBuffer()), mimeType };
}

/** Candidate pictures as image content, so the AI actually sees them before choosing. */
async function findImages(ctx: ActionCtx, userId: Id<"users">, args: any): Promise<Content[]> {
  const words = (Array.isArray(args?.words) ? args.words : []) as { term: string; imageQuery: string }[];
  if (!words.length) throw new Error("Pass at least one word");
  if (words.length > MAX_REVIEW_WORDS) throw new Error(`Send at most ${MAX_REVIEW_WORDS} words per call so you can review each picture`);

  const perWord = await Promise.all(
    words.map(async (w) => {
      const found = await searchOpenverse(String(w.imageQuery ?? w.term), CANDIDATES_PER_WORD);
      const withData = await Promise.all(found.map(async (f) => ({ ...f, image: await fetchImage(f.url) })));
      return { term: String(w.term), query: String(w.imageQuery), candidates: withData.filter((c) => c.image) };
    }),
  );
  const ids = await ctx.runMutation(internal.images.saveCandidates, {
    userId,
    items: perWord.flatMap((w) => w.candidates.map((c) => ({ term: w.term, url: c.url, credit: c.credit }))),
  });

  const content: Content[] = [{ type: "text", text: "Look at each picture. For every word choose the imageId that clearly shows it, or use noImage." }];
  let i = 0;
  for (const w of perWord) {
    content.push({ type: "text", text: `\nWord "${w.term}" (query "${w.query}"): ${w.candidates.length ? `${w.candidates.length} candidates` : "no pictures found, try another query or use noImage"}` });
    for (const c of w.candidates) {
      content.push({ type: "text", text: `imageId: ${ids[i++]}` });
      content.push({ type: "image", data: c.image!.data, mimeType: c.image!.mimeType });
    }
  }
  return content;
}

async function addWords(ctx: ActionCtx, userId: Id<"users">, learn: string, native: string, args: any) {
  const input = (Array.isArray(args.words) ? args.words : []) as NewWord[];
  if (input.length > 100) throw new Error("Send at most 100 words per call");
  const images = await ctx.runQuery(internal.images.getCandidates, { userId, ids: input.map((w) => String(w.imageId ?? "")) });

  const rejected: { term: string; reason: string }[] = [];
  const words = [];
  for (const [i, w] of input.entries()) {
    const term = String(w.term ?? "");
    if (!w.imageId && w.noImage !== true) {
      rejected.push({ term, reason: "No picture decision. Call find_images, look at the candidates, then pass imageId or noImage: true." });
      continue;
    }
    const image = w.imageId ? images[i] : null;
    if (w.imageId && !image) {
      rejected.push({ term, reason: `Unknown imageId "${w.imageId}". Use an imageId returned by find_images.` });
      continue;
    }
    const gender = (["m", "f", "n"] as const).find((g) => g === w.gender);
    words.push({ term, translation: String(w.translation ?? ""), article: w.article, ipa: w.ipa, gender, imageUrl: image?.url, imageCredit: image?.credit });
  }
  const res = words.length ? await ctx.runMutation(internal.words.addMany, { userId, learn, native, words }) : { added: [], skipped: [] };
  return { ...res, rejected };
}

async function updateWord(ctx: ActionCtx, userId: Id<"users">, learn: string, native: string, args: any) {
  const changes: Record<string, unknown> = {};
  if (typeof args.newTerm === "string") changes.term = args.newTerm;
  if (typeof args.translation === "string") changes.translation = args.translation;
  for (const k of ["article", "ipa"] as const) if (typeof args[k] === "string" || args[k] === null) changes[k] = args[k];
  if (args.gender === null || args.gender === "m" || args.gender === "f" || args.gender === "n") changes.gender = args.gender;
  if (args.noImage === true) changes.image = null;
  else if (args.imageId) {
    const [image] = await ctx.runQuery(internal.images.getCandidates, { userId, ids: [String(args.imageId)] });
    if (!image) throw new Error(`Unknown imageId "${args.imageId}". Use an imageId returned by find_images.`);
    changes.image = image;
  }
  if (!Object.keys(changes).length) throw new Error("Nothing to change. Pass at least one field to update.");
  return ctx.runMutation(internal.words.updateByTerm, { userId, learn, native, term: String(args.term ?? ""), changes });
}

async function callTool(ctx: ActionCtx, userId: Id<"users">, name: string, args: any): Promise<Content[]> {
  const text = (out: unknown): Content[] => [{ type: "text", text: JSON.stringify(out) }];
  if (name === "list_courses") return text(await ctx.runQuery(internal.courses.listForUser, { userId }));
  if (name === "find_images") return findImages(ctx, userId, args);
  const learn = String(args?.learn ?? "");
  const native = String(args?.native ?? "");
  if (!isLanguage(learn) || !isLanguage(native)) throw new Error(`learn and native must be language codes: ${codes.join(", ")}`);
  if (name === "list_words") return text(await ctx.runQuery(internal.words.listForUser, { userId, learn, native }));
  if (name === "add_words") return text(await addWords(ctx, userId, learn, native, args));
  if (name === "update_word") return text(await updateWord(ctx, userId, learn, native, args));
  if (name === "delete_words") {
    const terms = (Array.isArray(args.terms) ? args.terms : []).map(String);
    if (!terms.length || terms.length > 100) throw new Error("Pass 1 to 100 terms");
    return text(await ctx.runMutation(internal.words.deleteByTerms, { userId, learn, native, terms }));
  }
  throw new Error(`Unknown tool: ${name}`);
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const handle = httpAction(async (ctx, req) => {
  const token = new URL(req.url).pathname.split("/").pop() ?? "";
  const userId = token ? await ctx.runQuery(internal.mcpTokens.userForToken, { token }) : null;
  if (!userId) return json({ error: "invalid token" }, 401);
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });

  let msg: any;
  try {
    msg = await req.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  if (msg.id === undefined) return new Response(null, { status: 202 }); // notification, e.g. notifications/initialized

  const reply = (result: unknown) => json({ jsonrpc: "2.0", id: msg.id, result });
  switch (msg.method) {
    case "initialize":
      return reply({
        protocolVersion: msg.params?.protocolVersion ?? PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: "lazylingo", version: "2.0.0" },
        instructions: INSTRUCTIONS,
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: TOOLS });
    case "tools/call":
      try {
        return reply({ content: await callTool(ctx, userId, msg.params?.name, msg.params?.arguments) });
      } catch (e) {
        const message = e instanceof ConvexError ? String(e.data) : e instanceof Error ? e.message : String(e);
        return reply({ content: [{ type: "text", text: message }], isError: true });
      }
    default:
      return json({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: `Method not found: ${msg.method}` } });
  }
});
