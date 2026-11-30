import type { D1Database } from "@cloudflare/workers-types";

type CommentEnv = { DB: D1Database };

type PagesContext<TEnv> = {
  request: Request;
  env: TEnv;
  context: { waitUntil(promise: Promise<unknown>): void };
};
type PagesFunction<TEnv = unknown> = (context: PagesContext<TEnv>) =>
  | Response
  | Promise<Response>;

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const MAX_BODY_LENGTH = 2000;
const MAX_NICKNAME_LENGTH = 50;
const THROTTLE_WINDOW_MS = 60_000;
const MAX_COMMENTS_PER_WINDOW = 3;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });
}

export const onRequestGet: PagesFunction<CommentEnv> = async ({ request, env }) => {
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug") ?? "").replace(/^\/+|\/+$/g, "");
  if (!slug) return json({ error: "Missing ?slug=" }, 400);

  const result = await env.DB
    .prepare(
      "SELECT id, post_slug, nickname, body, created_at FROM comments WHERE post_slug = ? AND status = 'published' ORDER BY created_at ASC",
    )
    .bind(slug)
    .all<{ id: number; post_slug: string; nickname: string; body: string; created_at: number }>();

  const rows = (result.results ?? []).map((r) => ({
    id: r.id,
    postSlug: r.post_slug,
    nickname: r.nickname,
    body: r.body,
    createdAt: new Date(r.created_at * 1000),
  }));

  return json({
    comments: rows.map((c) => ({
      id: c.id,
      nickname: c.nickname,
      body: c.body,
      createdAt: new Date((c.createdAt as Date).getTime()).toISOString(),
    })),
  });
};

export const onRequestPost: PagesFunction<CommentEnv> = async ({ request, env, context }) => {
  // Honeypot: bots fill hidden fields; humans never see it.
  const body = (await request.json().catch(() => null)) as
    | { slug?: string; nickname?: string; body?: string; website?: string }
    | null;
  if (!body || body.website) return json({ ok: true }); // pretend success to bots

  const slug =
    typeof body.slug === "string" ? body.slug.replace(/^\/+|\/+$/g, "").slice(0, 200) : "";
  const nickname = typeof body.nickname === "string" ? body.nickname.trim().slice(0, MAX_NICKNAME_LENGTH) : "";
  const text = typeof body.body === "string" ? body.body.trim().slice(0, MAX_BODY_LENGTH) : "";

  if (!slug || !nickname || !text) {
    return json({ error: "nickname và nội dung là bắt buộc." }, 422);
  }

  // Per-IP rate limit via a lightweight D1 counter keyed by IP + minute.
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const minute = Math.floor(Date.now() / 60_000);
  const key = `throttle:${ip}:${minute}`;
  const bucket = await env.DB
    .prepare("SELECT value FROM kv_counters WHERE key = ?")
    .bind(key)
    .all<{ value: number }>();
  const used = bucket.results?.[0]?.value ?? 0;
  if (used >= MAX_COMMENTS_PER_WINDOW) {
    return json({ error: "Bạn đang gửi bình luận quá nhanh. Hãy thử lại sau 1 phút." }, 429);
  }
  await env.DB
    .prepare(
      `INSERT INTO kv_counters (key, value, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = value + 1`,
    )
    .bind(key, used + 1, Date.now() + THROTTLE_WINDOW_MS)
    .run();

  const ins = await env.DB
    .prepare("INSERT INTO comments (post_slug, nickname, body) VALUES (?, ?, ?)")
    .bind(slug, nickname, text)
    .run();
  const inserted = { id: Number(ins.meta.last_row_id) };

  context.waitUntil(
    env.DB.prepare("DELETE FROM kv_counters WHERE expires_at < ?").bind(Date.now()).run(),
  );

  return json({ ok: true, id: inserted.id }, 201);
};

export const onRequestOptions: PagesFunction = async () => new Response(null, { status: 204, headers: CORS_HEADERS });
