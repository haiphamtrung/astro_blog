# GLOSSARY

Domain terms for this blog project. Vocabulary only — no implementation details.

## Post

A single written entry published in the blog. Identified by a stable slug derived
from its file name and path (e.g. `hello-world`). Has exactly one author, an
optional description, a set of tags, and a publishing status.

## Post status

Lifecycle state of a Post:

- **draft** — not yet visible to readers; visible in the CMS and in dev mode.
- **published** — visible to readers on the live site.

Posts default to **published**.

## Media asset

An image or file uploaded through the CMS and stored in object storage. Referenced
by URL inside post content. Not tracked in Git.

## Comment

A visitor's reply attached to one Post, carrying only a nickname and a body.
No accounts, no threads (threading is reserved but unused). Comments are
post-trust: they appear immediately once submitted, subject to anti-spam limits.
