import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { findOrCreateCourse, ownCourse } from "./courses";
import { SPACING_MS, spokenText } from "./audio";
import { applySessionResult, isLearned } from "./lib/progress";
import { vGender } from "./schema";

export async function requireUserId(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("Not signed in");
  return userId as Id<"users">;
}

async function ownWord(ctx: MutationCtx, id: Id<"words">) {
  const userId = await requireUserId(ctx);
  const word = await ctx.db.get(id);
  if (!word || word.userId !== userId) throw new ConvexError("Word not found");
  return word;
}

const withAudioUrl = async (ctx: QueryCtx, w: Doc<"words">) => ({
  ...w,
  audioUrl: w.audioId ? await ctx.storage.getUrl(w.audioId) : null,
});

export const vNewWord = v.object({
  term: v.string(),
  translation: v.string(),
  article: v.optional(v.string()),
  gender: v.optional(vGender),
  ipa: v.optional(v.string()),
  imageUrl: v.optional(v.string()),
  imageCredit: v.optional(v.string()),
});

const byCourse = (ctx: QueryCtx, courseId: Id<"courses">) =>
  ctx.db.query("words").withIndex("by_course_term", (q) => q.eq("courseId", courseId));

export const list = query({
  args: { courseId: v.id("courses"), filter: v.optional(v.union(v.literal("learning"), v.literal("learned"))) },
  handler: async (ctx, { courseId, filter }) => {
    await ownCourse(ctx, await requireUserId(ctx), courseId);
    const words = await byCourse(ctx, courseId).collect();
    const shown = filter ? words.filter((w) => isLearned(w.level) === (filter === "learned")) : words;
    return Promise.all(shown.map((w) => withAudioUrl(ctx, w)));
  },
});

// Shared by the app's `add` and MCP's `addMany`: trims, skips duplicates, schedules pronunciation lookup.
async function insertWords(ctx: MutationCtx, course: Doc<"courses">, words: (typeof vNewWord.type)[]) {
  const added: string[] = [];
  const skipped: string[] = [];
  for (const w of words) {
    const term = w.term.trim();
    const translation = w.translation.trim();
    if (!term || !translation) continue;
    const dup = await ctx.db
      .query("words")
      .withIndex("by_course_term", (q) => q.eq("courseId", course._id).eq("term", term))
      .first();
    if (dup) {
      skipped.push(term);
      continue;
    }
    const wordId = await ctx.db.insert("words", { ...w, term, translation, userId: course.userId, courseId: course._id, level: 0, dueAt: 0 });
    const text = spokenText({ term, article: w.article });
    await ctx.scheduler.runAfter(added.length * SPACING_MS, internal.audio.fetchPronunciation, { wordId, text, lang: course.learn });
    added.push(term);
  }
  return { added, skipped };
}

export const add = mutation({
  args: { courseId: v.id("courses"), word: vNewWord },
  handler: async (ctx, { courseId, word }) => insertWords(ctx, await ownCourse(ctx, await requireUserId(ctx), courseId), [word]),
});

/** MCP: adds to the course for this language pair, creating it if needed. */
export const addMany = internalMutation({
  args: { userId: v.id("users"), learn: v.string(), native: v.string(), words: v.array(vNewWord) },
  handler: async (ctx, { userId, learn, native, words }) => {
    const course = (await ctx.db.get(await findOrCreateCourse(ctx, userId, learn, native)))!;
    return insertWords(ctx, course, words);
  },
});

export const listForUser = internalQuery({
  args: { userId: v.id("users"), learn: v.string(), native: v.string() },
  handler: async (ctx, { userId, learn, native }) => {
    const course = await ctx.db
      .query("courses")
      .withIndex("by_user_pair", (q) => q.eq("userId", userId).eq("learn", learn).eq("native", native))
      .first();
    if (!course) return [];
    const words = await byCourse(ctx, course._id).collect();
    return words.map((w) => ({ term: w.term, translation: w.translation, article: w.article, hasPicture: !!w.imageUrl, learned: isLearned(w.level) }));
  },
});

async function courseByPair(ctx: QueryCtx, userId: Id<"users">, learn: string, native: string) {
  return ctx.db
    .query("courses")
    .withIndex("by_user_pair", (q) => q.eq("userId", userId).eq("learn", learn).eq("native", native))
    .first();
}

const findTerm = (ctx: QueryCtx, courseId: Id<"courses">, term: string) =>
  ctx.db
    .query("words")
    .withIndex("by_course_term", (q) => q.eq("courseId", courseId).eq("term", term.trim()))
    .first();

/** MCP: edit one word found by its current term. `null` clears an optional field. Progress is kept. */
export const updateByTerm = internalMutation({
  args: {
    userId: v.id("users"),
    learn: v.string(),
    native: v.string(),
    term: v.string(),
    changes: v.object({
      term: v.optional(v.string()),
      translation: v.optional(v.string()),
      article: v.optional(v.union(v.string(), v.null())),
      gender: v.optional(v.union(vGender, v.null())),
      ipa: v.optional(v.union(v.string(), v.null())),
      image: v.optional(v.union(v.object({ url: v.string(), credit: v.string() }), v.null())),
    }),
  },
  handler: async (ctx, { userId, learn, native, term, changes }) => {
    const course = await courseByPair(ctx, userId, learn, native);
    const word = course && (await findTerm(ctx, course._id, term));
    if (!course || !word) throw new ConvexError(`No word "${term}" in the ${learn}/${native} course. Use list_words to check the spelling.`);

    const patch: Partial<Doc<"words">> = {};
    if (changes.term !== undefined) {
      const next = changes.term.trim();
      if (!next) throw new ConvexError("term can't be empty");
      if (next !== word.term && (await findTerm(ctx, course._id, next))) throw new ConvexError(`"${next}" is already in this course`);
      patch.term = next;
    }
    if (changes.translation !== undefined) {
      if (!changes.translation.trim()) throw new ConvexError("translation can't be empty");
      patch.translation = changes.translation.trim();
    }
    if (changes.article !== undefined) patch.article = changes.article?.trim() || undefined;
    if (changes.gender !== undefined) patch.gender = changes.gender ?? undefined;
    if (changes.ipa !== undefined) patch.ipa = changes.ipa ?? undefined;
    if (changes.image !== undefined) {
      patch.imageUrl = changes.image?.url;
      patch.imageCredit = changes.image?.credit;
    }
    await ctx.db.patch(word._id, patch);

    const updated = { ...word, ...patch };
    if (updated.term !== word.term || updated.article !== word.article) {
      await ctx.scheduler.runAfter(0, internal.audio.fetchPronunciation, { wordId: word._id, text: spokenText(updated), lang: course.learn });
    }
    return { updated: updated.term, changed: Object.keys(patch) };
  },
});

/** MCP: delete words by term. Returns what was deleted and what wasn't found. */
export const deleteByTerms = internalMutation({
  args: { userId: v.id("users"), learn: v.string(), native: v.string(), terms: v.array(v.string()) },
  handler: async (ctx, { userId, learn, native, terms }) => {
    const course = await courseByPair(ctx, userId, learn, native);
    const deleted: string[] = [];
    const notFound: string[] = [];
    for (const term of terms) {
      const word = course && (await findTerm(ctx, course._id, term));
      if (!word) {
        notFound.push(term);
        continue;
      }
      if (word.audioId) await ctx.storage.delete(word.audioId);
      await ctx.db.delete(word._id);
      deleted.push(word.term);
    }
    return { deleted, notFound };
  },
});

export const remove = mutation({
  args: { id: v.id("words") },
  handler: async (ctx, { id }) => {
    const word = await ownWord(ctx, id);
    if (word.audioId) await ctx.storage.delete(word.audioId);
    await ctx.db.delete(id);
  },
});

export const markNotLearned = mutation({
  args: { id: v.id("words") },
  handler: async (ctx, { id }) => {
    await ownWord(ctx, id);
    await ctx.db.patch(id, { level: 0, dueAt: Date.now() });
  },
});

export const pickSession = query({
  args: { courseId: v.id("courses"), size: v.number(), now: v.number() }, // `now` from the client keeps the query cacheable
  handler: async (ctx, { courseId, size, now }) => {
    const course = await ownCourse(ctx, await requireUserId(ctx), courseId);
    const n = Math.min(Math.max(size, 1), 20);
    // Oldest-added due words first, with some randomness: n picked from the 3n oldest, so early words get learned quickly.
    // ponytail: collects every due word of the course; fine for a few thousand words, add a creation-time index past that.
    const oldest = (await ctx.db
      .query("words")
      .withIndex("by_course_due", (q) => q.eq("courseId", courseId).lte("dueAt", now))
      .collect())
      .sort((a, b) => a._creationTime - b._creationTime)
      .slice(0, n * 3);
    const due = shuffle(oldest).slice(0, n); // Math.random is seeded per query run in Convex, so the same args give the same lesson
    // Distractors for multiple choice: any words of this course.
    const pool = await byCourse(ctx, courseId).take(60);
    return {
      learn: course.learn,
      words: await Promise.all(due.map((w) => withAudioUrl(ctx, w))),
      pool: pool.map((w) => ({ _id: w._id, term: w.term, translation: w.translation, imageUrl: w.imageUrl })),
    };
  },
});

export const finishSession = mutation({
  args: { results: v.array(v.object({ wordId: v.id("words"), errors: v.number() })) },
  handler: async (ctx, { results }) => {
    const now = Date.now();
    const out = [];
    for (const { wordId, errors } of results) {
      const word = await ownWord(ctx, wordId);
      const next = applySessionResult(word.level, errors, now);
      await ctx.db.patch(wordId, next);
      out.push({ term: word.term, from: word.level, to: next.level });
    }
    return out;
  },
});

export const setAudio = internalMutation({
  args: { wordId: v.id("words"), audioId: v.id("_storage") },
  handler: async (ctx, { wordId, audioId }) => {
    const word = await ctx.db.get(wordId);
    if (!word) return ctx.storage.delete(audioId); // word deleted meanwhile
    if (word.audioId) await ctx.storage.delete(word.audioId); // replaced by a fresh recording
    await ctx.db.patch(wordId, { audioId });
  },
});

/** Replace or remove a word's picture (omit imageUrl to remove). */
export const setImage = mutation({
  args: { id: v.id("words"), imageUrl: v.optional(v.string()), imageCredit: v.optional(v.string()) },
  handler: async (ctx, { id, imageUrl, imageCredit }) => {
    await ownWord(ctx, id);
    await ctx.db.patch(id, { imageUrl, imageCredit: imageUrl ? imageCredit : undefined });
  },
});

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
