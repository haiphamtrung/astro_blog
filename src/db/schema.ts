import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const comments = sqliteTable("comments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Slug of the post this comment belongs to (stable URL identity).
  postSlug: text("post_slug").notNull(),
  // Display name chosen by the visitor (no accounts).
  nickname: text("nickname").notNull(),
  body: text("body").notNull(),
  // Reserved for threaded replies (flat comments for now).
  parentId: integer("parent_id"),
  // Reserved for moderation; post-trust means everything lands as "published".
  status: text("status", { enum: ["published", "spam", "removed"] }).notNull().default("published"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export type Comment = typeof comments.$inferSelect;
export type NewComment = typeof comments.$inferInsert;
