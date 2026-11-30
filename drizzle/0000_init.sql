CREATE TABLE `comments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`post_slug` text NOT NULL,
	`nickname` text NOT NULL,
	`body` text NOT NULL,
	`parent_id` integer,
	`status` text DEFAULT 'published' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);

CREATE TABLE IF NOT EXISTS `kv_counters` (
	`key` text PRIMARY KEY NOT NULL,
	`value` integer NOT NULL,
	`expires_at` integer NOT NULL
);
