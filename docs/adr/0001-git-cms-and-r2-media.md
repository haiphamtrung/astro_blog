# ADR 0001: Git-based CMS (Sveltia) + R2 object storage for media

## Status

Accepted (2026-07-09)

## Context

We need a CMS for a small, mostly-personal Astro blog hosted on Cloudflare Pages,
deployed from GitHub. Constraints that matter:

- No database or dedicated server for content editing.
- Content changes must be reviewable (PRs) in Git.
- Media (images) must be cheap, fast, and not bloat the Git repo.
- Low-maintenance: no CMS instance to run, patch, or scale.

## Decision

Use **Sveltia CMS** (a Netlify/Decap successor) as a static admin that edits
files inside the repo and opens pull requests against GitHub. Media uploads go
**directly from the browser to Cloudflare R2** (signed via an R2 API token); only
the resulting URL lands in Markdown in Git.

## Consequences

- **Pro:** zero runtime to operate; every content change is a reviewable commit;
  media costs stay near zero and never slow down clones/pulls.
- **Con:** no in-DB search or relational queries over content — the blog's scale
  makes this acceptable.
- **Con:** R2 requires a CORS rule and a public URL to be configured per bucket.
- Editing from the CMS while local changes exist can conflict on the PR; the
  accepted workflow is to edit from one place at a time.

## Alternatives considered

- **Decap/Netlify CMS:** superseded by Sveltia, which is actively maintained.
- **Direct-to-git file editing only (no CMS):** workable but worse for media and
  for non-technical editors; Sveltia costs nothing extra.
- **Database-backed CMS (Strapi, Keystone, etc.):** rejected — adds a server and
  a DB for a project that has neither.
- **Storing images in Git:** rejected — bloats history; R2 is the right fit and
  is natively supported by Sveltia.
