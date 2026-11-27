import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const vGender = v.union(v.literal("m"), v.literal("f"), v.literal("n"));

export default defineSchema({
  users: defineTable({
    nativeLang: v.optional(v.string()), // language code, see convex/lib/languages.ts
    activeCourseId: v.optional(v.id("courses")),
  }),
  // A course is one language pair: learn `learn` from `native`.
  courses: defineTable({
    userId: v.id("users"),
    learn: v.string(),
    native: v.string(),
  }).index("by_user_pair", ["userId", "learn", "native"]),
  words: defineTable({
    userId: v.id("users"),
    courseId: v.id("courses"),
    term: v.string(), // language being learned, without article
    translation: v.string(), // native language
    article: v.optional(v.string()),
    gender: v.optional(vGender),
    imageUrl: v.optional(v.string()),
    imageCredit: v.optional(v.string()),
    audioId: v.optional(v.id("_storage")),
    ipa: v.optional(v.string()),
    level: v.number(), // 0..5, learned when >= 2
    dueAt: v.number(),
    lastStudiedAt: v.optional(v.number()),
  })
    .index("by_course_due", ["courseId", "dueAt"])
    .index("by_course_term", ["courseId", "term"]),
  // Pictures offered to the MCP-connected AI by find_images; add_words only accepts these ids (forces a visual review).
  imageCandidates: defineTable({ userId: v.id("users"), term: v.string(), url: v.string(), credit: v.string() }).index("by_user", ["userId"]),
  mcpTokens: defineTable({ userId: v.id("users"), token: v.string() })
    .index("by_token", ["token"])
    .index("by_user", ["userId"]),
});
