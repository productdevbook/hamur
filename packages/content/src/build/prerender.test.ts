import { expect, test } from "bun:test"
import type { ContentConfig, ContentEntry } from "../types.ts"
import { loadStaticPreset } from "../../../../tests/utils/static-preset.ts"
import { pagePaths, resolvePrerender } from "./prerender.ts"

test("content.prerender is true by default on the static preset and false elsewhere", () => {
  expect(resolvePrerender(undefined, "static")).toBe(true)
  expect(resolvePrerender(undefined, "bun")).toBe(false)
  expect(resolvePrerender(false, "static")).toBe(false)
  expect(resolvePrerender(true, "node")).toBe(true)
})

test("content.prerender is true by default on every static preset, one of your own included", async () => {
  const own = await loadStaticPreset("own-static-host")
  for (const preset of ["cloudflare-pages-static", "vercel-static", "github-pages", own])
    expect([preset, resolvePrerender(undefined, preset)]).toEqual([preset, true])
  expect(resolvePrerender(undefined, "cloudflare-pages")).toBe(false)
})

test("a content.prerender that is not a boolean fails the build", () => {
  expect(() => resolvePrerender("yes", "static")).toThrow('content.prerender must be a boolean (got "yes")')
})

test("every page entry of every page collection is a path, drafts and data collections left out", () => {
  const config: ContentConfig = {
    collections: {
      docs: { type: "page", source: "docs/*.md" },
      blog: { type: "page", source: "blog/*.md" },
      authors: { type: "data", source: "authors/*.yml" },
    },
  }
  const index = {
    docs: [
      { path: "/docs/a", draft: false },
      { path: "/docs/b", draft: true },
    ],
    blog: [{ path: "/blog/x", draft: false }],
    authors: [{ path: "/not-a-page" }],
  } as unknown as Record<string, ContentEntry[]>
  expect(pagePaths(config, index)).toEqual(["/docs/a", "/blog/x"])
})

test("the pages of a closed collection are no paths to prerender", () => {
  const config: ContentConfig = {
    collections: {
      docs: { type: "page", source: "docs/*.md", read: "everyone" },
      guides: { type: "page", source: "guides/*.md", read: "signedIn" },
    },
  }
  const index = {
    docs: [{ path: "/docs/a", draft: false }],
    guides: [{ path: "/guides/a", draft: false }],
  } as unknown as Record<string, ContentEntry[]>
  expect(pagePaths(config, index)).toEqual(["/docs/a"])
})
