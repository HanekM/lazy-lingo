import { ConvexError, v } from "convex/values";
import { action, internalMutation, internalQuery } from "./_generated/server";

export const UA = "lazylingo/1.0 (personal vocabulary trainer)";

type OpenverseResult = { thumbnail?: string; url: string; creator?: string; license: string; license_version?: string };

// Openverse: CC-licensed images, anonymous access. ponytail: anonymous rate limit (~100/day); register an Openverse API key if imports hit 429.
export async function searchOpenverse(query: string, limit = 6) {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=${limit}&mature=false`;
  const res = await fetch(url, { headers: { "User-Agent": UA } }).catch(() => null);
  if (!res?.ok) return [];
  const data = (await res.json()) as { results?: OpenverseResult[] };
  return (data.results ?? []).map((r) => ({
    url: r.thumbnail ?? r.url,
    credit: `${r.creator ?? "Unknown"} · CC ${r.license.toUpperCase()} ${r.license_version ?? ""}`.trim(),
  }));
}

export const search = action({
  args: { query: v.string() },
  handler: async (ctx, { query }) => {
    if (!(await ctx.auth.getUserIdentity())) throw new ConvexError("Not signed in");
    return query.trim() ? searchOpenverse(query.trim()) : [];
  },
});

const DAY = 24 * 60 * 60 * 1000;

export const saveCandidates = internalMutation({
  args: { userId: v.id("users"), items: v.array(v.object({ term: v.string(), url: v.string(), credit: v.string() })) },
  handler: async (ctx, { userId, items }) => {
    // Candidates are short-lived: drop this user's ones older than a day.
    const old = await ctx.db.query("imageCandidates").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    for (const c of old) if (c._creationTime < Date.now() - DAY) await ctx.db.delete(c._id);
    const ids = [];
    for (const item of items) ids.push(await ctx.db.insert("imageCandidates", { userId, ...item }));
    return ids;
  },
});

/** Resolves reviewed candidate ids, only the user's own. Unknown or foreign ids map to null. */
export const getCandidates = internalQuery({
  args: { userId: v.id("users"), ids: v.array(v.string()) },
  handler: async (ctx, { userId, ids }) =>
    Promise.all(
      ids.map(async (id) => {
        const nid = ctx.db.normalizeId("imageCandidates", id);
        const c = nid ? await ctx.db.get(nid) : null;
        return c && c.userId === userId ? { url: c.url, credit: c.credit } : null;
      }),
    ),
});
