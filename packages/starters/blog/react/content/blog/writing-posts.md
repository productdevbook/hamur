---
title: Writing posts
description: How a post becomes a page and an RSS item.
date: "2026-01-08"
---

# Writing posts

Add `content/blog/<slug>.md` and it is served at `/blog/<slug>`, listed on the home page and in `/rss.xml`, newest first.

- `app/pages/blog/[slug].tsx` renders a post.
- `server/rss.ts` writes the feed.
