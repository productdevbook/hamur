import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { ContentConfig, ContentEntry, LlmsOptions, PageEntry } from "../types.ts"
import { rowEntryIds } from "./db.ts"
import { llmsFullText, llmsSections, llmsText, rawPath, rawSource, resolveLlms, resolveRaw } from "./raw.ts"

const config: ContentConfig = {
  collections: {
    docs: { type: "page", source: "docs/*.md" },
    authors: { type: "data", source: "authors/*.yml" },
  },
}

const entry = (id: string, fields: Record<string, unknown>) =>
  ({
    collection: "docs",
    id,
    stem: id,
    extension: "md",
    path: `/docs/${id}`,
    draft: false,
    ...fields,
  }) as unknown as ContentEntry

const index = {
  docs: [
    entry("intro", { title: "Introduction", description: "First steps.", level: 1 }),
    entry("deep", { title: "A [deep] dive", description: "Line one.\nLine two.", level: 2 }),
    entry("bare", { title: undefined }),
  ],
}

test('content.raw is false by default and must be a boolean or "body"', () => {
  expect(resolveRaw(undefined)).toBe(false)
  expect(resolveRaw(true)).toBe(true)
  expect(resolveRaw("body")).toBe("body")
  expect(() => resolveRaw("file")).toThrow('content.raw must be a boolean or "body" (got "file")')
})

test("a page path maps to <path>.md and / to /index.md", () => {
  expect(rawPath("/blog/hello")).toBe("/blog/hello.md")
  expect(rawPath("/")).toBe("/index.md")
  expect(rawPath("/docs/")).toBe("/docs.md")
})

test("content.llms is checked against site.url and the collections", () => {
  const ok = { title: "Docs", sections: [{ title: "Pages", collection: "docs" }] }
  expect(resolveLlms(undefined, config, undefined)).toBeUndefined()
  expect(resolveLlms(ok, config, "https://example.com")).toBe(ok)
  expect(() => resolveLlms(ok, config, undefined)).toThrow("content.llms needs site.url for absolute page URLs")
  expect(() => resolveLlms({ sections: [] }, config, "https://example.com")).toThrow(
    "content.llms must be { title: string",
  )
  expect(() =>
    resolveLlms({ title: "Docs", sections: [{ title: "A", collection: "authors" }] }, config, "https://example.com"),
  ).toThrow('content.llms.sections[0].collection "authors" is not a page collection')
  expect(() =>
    resolveLlms({ title: "Docs", sections: [{ title: "A", collection: "nope" }] }, config, "https://example.com"),
  ).toThrow('content.llms.sections[0].collection "nope" is not a collection of content.config.ts')
})

test("llms.txt has the title, the description, and a list per section with absolute URLs", () => {
  const llms: LlmsOptions = {
    title: "Hamur Docs",
    description: "Everything\nabout Hamur.",
    sections: [{ title: "Guides", collection: "docs" }],
  }
  const text = llmsText(llms, llmsSections(llms, config, index), "https://example.com", "/")
  expect(text).toBe(
    [
      "# Hamur Docs",
      "",
      "> Everything about Hamur.",
      "",
      "## Guides",
      "",
      "- [Introduction](https://example.com/docs/intro): First steps.",
      "- [A \\[deep\\] dive](https://example.com/docs/deep): Line one. Line two.",
      "- [/docs/bare](https://example.com/docs/bare)",
      "",
    ].join("\n"),
  )
})

test("app.baseURL sits between the origin and the path, and a section's where narrows its pages", () => {
  const llms: LlmsOptions = {
    title: "T",
    sections: [
      { title: "Advanced", collection: "docs", where: { field: "level", operator: ">", value: 1 } },
      { title: "All", collection: "docs", where: [{ field: "level", operator: "IS NOT NULL" }] },
    ],
  }
  const sections = llmsSections(llms, config, index)
  expect(sections.map((section) => section.entries.map((item) => item.id))).toEqual([["deep"], ["intro", "deep"]])
  expect(llmsText(llms, sections, "https://example.com", "/base/")).toContain(
    "- [A \\[deep\\] dive](https://example.com/base/docs/deep)",
  )
})

test("llms-full.txt joins the sources with a rule", () => {
  expect(llmsFullText(["# A", "# B"])).toBe("# A\n\n---\n\n# B\n")
})

test("a static build of a mixed collection writes an unedited file entry's file and a row's entry as its body", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-raw-"))
  try {
    const source = "---\ntitle: Introduction\n---\n\n# Welcome\n"
    await Bun.write(join(dir, "intro.md"), source)
    await Bun.write(join(dir, "deep.md"), "---\ntitle: Deep\n---\n\nOld text.\n")
    const body = (text: string) => ["root", {}, ["p", {}, text]]
    const intro = entry("intro", { title: "Introduction", body: body("Welcome") })
    const deep = entry("deep", { title: "Deep", body: body("Old text.") })
    const edited = { ...deep, body: body("Edited text.") } as ContentEntry
    const added = entry("faq", { title: "FAQ", body: body("Asked.") })
    const files = [intro, deep]
    const fromRow = rowEntryIds(files, [intro, edited, added])
    expect([...fromRow].sort()).toEqual(["deep", "faq"])
    const index = {
      file: (_: string, id: string) => (id === "faq" ? undefined : join(dir, `${id}.md`)),
      body: (_: string, id: string) => (id === "intro" ? source : undefined),
      fromRow: (_: string, id: string) => fromRow.has(id),
    }
    const mixed = { type: "page" as const, source: "docs/*.md", store: "db" as const }
    const text = (found: ContentEntry, raw: boolean | "body") => rawSource(found as PageEntry, mixed, raw, index)
    expect(await text(intro, true)).toBe(source)
    expect(await text(intro, "body")).toBe(source)
    expect(await text(edited, true)).toBe("Edited text.\n")
    expect(await text(added, true)).toBe("Asked.\n")
    expect(
      await rawSource(added as PageEntry, { type: "page", store: "db" }, true, { ...index, fromRow: () => false }),
    ).toBe("Asked.\n")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
