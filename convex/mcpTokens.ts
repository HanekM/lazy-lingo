import { v } from "convex/values";
import { internalQuery, mutation, query } from "./_generated/server";
import { requireUserId } from "./words";

export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const row = await ctx.db.query("mcpTokens").withIndex("by_user", (q) => q.eq("userId", userId)).first();
    return row?.token ?? null;
  },
});

export const regenerate = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const old = await ctx.db.query("mcpTokens").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    for (const r of old) await ctx.db.delete(r._id);
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    await ctx.db.insert("mcpTokens", { userId, token });
    return token;
  },
});

export const userForToken = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) =>
    (await ctx.db.query("mcpTokens").withIndex("by_token", (q) => q.eq("token", token)).first())?.userId ?? null,
});
