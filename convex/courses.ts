import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { isLanguage } from "./lib/languages";
import { isLearned } from "./lib/progress";
import { requireUserId } from "./words";

export async function ownCourse(ctx: QueryCtx, userId: Id<"users">, courseId: Id<"courses">) {
  const course = await ctx.db.get(courseId);
  if (!course || course.userId !== userId) throw new ConvexError("Course not found");
  return course;
}

export async function findOrCreateCourse(ctx: MutationCtx, userId: Id<"users">, learn: string, native: string) {
  if (!isLanguage(learn) || !isLanguage(native)) throw new ConvexError("Unknown language code");
  if (learn === native) throw new ConvexError("Pick two different languages");
  const existing = await ctx.db
    .query("courses")
    .withIndex("by_user_pair", (q) => q.eq("userId", userId).eq("learn", learn).eq("native", native))
    .first();
  return existing?._id ?? (await ctx.db.insert("courses", { userId, learn, native }));
}

async function coursesWithStats(ctx: QueryCtx, userId: Id<"users">) {
  const courses = await ctx.db.query("courses").withIndex("by_user_pair", (q) => q.eq("userId", userId)).collect();
  return Promise.all(
    courses.map(async (c) => {
      const words = await ctx.db.query("words").withIndex("by_course_term", (q) => q.eq("courseId", c._id)).collect();
      return { ...c, total: words.length, learned: words.filter((w) => isLearned(w.level)).length };
    }),
  );
}

/** Everything the app shell needs: the user's language, their courses with progress, and the active one. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const user = await ctx.db.get(userId);
    const courses = await coursesWithStats(ctx, userId);
    const active = courses.find((c) => c._id === user?.activeCourseId) ?? courses[0] ?? null;
    return { nativeLang: user?.nativeLang ?? null, courses, active };
  },
});

export const create = mutation({
  args: { learn: v.string(), native: v.string() },
  handler: async (ctx, { learn, native }) => {
    const userId = await requireUserId(ctx);
    const courseId = await findOrCreateCourse(ctx, userId, learn, native);
    const user = await ctx.db.get(userId);
    await ctx.db.patch(userId, { activeCourseId: courseId, nativeLang: user?.nativeLang ?? native });
    return courseId;
  },
});

export const setActive = mutation({
  args: { courseId: v.id("courses") },
  handler: async (ctx, { courseId }) => {
    const userId = await requireUserId(ctx);
    await ownCourse(ctx, userId, courseId);
    await ctx.db.patch(userId, { activeCourseId: courseId });
  },
});

export const setNativeLang = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    if (!isLanguage(code)) throw new ConvexError("Unknown language code");
    await ctx.db.patch(await requireUserId(ctx), { nativeLang: code });
  },
});

export const listForUser = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) =>
    (await coursesWithStats(ctx, userId)).map(({ learn, native, total, learned }) => ({ learn, native, words: total, learned })),
});
