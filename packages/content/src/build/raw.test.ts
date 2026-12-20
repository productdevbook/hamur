import { afterEach, describe, expect, test, spyOn } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { defineModule } from "hamur/kit"
import { createContext } from "../../../hamur/src/build/context.ts"
import { publicSources } from "../../../hamur/src/kit/assets.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { ContentConfig, ContentEntry, LlmsOptions, PageEntry } from "../types.ts"
import { rowEntryIds } from "./db.ts"
import type { ContentIndex } from "./index.ts"
import { llmsFullText, llmsSections, llmsText, rawPath, rawSource, resolveLlms, resolveRaw, setupRaw } from "./raw.ts"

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

test("a section of a closed collection lists no page", () => {
  const closed: ContentConfig = { collections: { docs: { type: "page", source: "docs/*.md", read: "signedIn" } } }
  const llms: LlmsOptions = { title: "T", sections: [{ title: "Guides", collection: "docs" }] }
  expect(llmsSections(llms, closed, index)).toEqual([{ title: "Guides", entries: [] }])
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

describe("the files and the server templates of a build", () => {
  const apps: FakeApp[] = []
  afterEach(async () => {
    for (const app of apps.splice(0)) await app.cleanup()
  })

  const collections: ContentConfig = {
    collections: {
      docs: { type: "page", source: "docs/*.md" },
      posts: { type: "page", store: "db" },
      mixed: { type: "page", source: "mixed/*.md", store: "db" },
    },
  }
  const sections = [
    { title: "Guides", collection: "docs" },
    { title: "Posts", collection: "posts", where: { field: "title", operator: "<>" as const, value: "Hidden" } },
  ]
  const entries = {
    docs: [
      entry("intro", { title: "Introduction", description: "First steps." }),
      entry("locked", { title: "Locked" }),
    ],
    posts: [],
    mixed: [entry("faq", { collection: "mixed", title: "FAQ" })],
  }
  const read: ContentIndex = {
    read: async () => entries,
    file: () => undefined,
    body: (_, id) => `# ${id}\n`,
    fromRow: () => false,
    rebuild: async () => [],
    reset: () => {},
  }

  const cms = defineModule({ meta: { name: "@hamur/cms" }, setup: () => {} })

  async function built(
    llms: LlmsOptions["sections"],
    preset: string,
    files: Record<string, string> = {},
    modules: Array<ReturnType<typeof cms>> = [],
    index = read,
  ) {
    const app = await createApp({ "app/pages/index.ts": 'export default () => "home";', ...files })
    apps.push(app)
    const content = defineModule({
      meta: { name: "raw-test" },
      setup: (_options, hamur) =>
        setupRaw({ raw: "body", llms: { title: "Site", sections: llms } }, collections, index, hamur),
    })
    const hamur = await createContext({
      rootDir: app.root,
      overrides: {
        preset,
        site: { url: "https://example.com" },
        routeRules: { "/docs/locked": { basicAuth: { username: "admin", password: "secret" } } },
        use: [content(), ...modules],
      },
    })
    const source = (name: string) => hamur.vfs.source(`#hamur/content/${name}`, "server")
    const templates = { llms: await source("llms"), full: await source("llms-full") }
    await hamur.hooks.callHook("build:before")
    return { ...templates, files: [...(await publicSources(hamur)).keys()].sort() }
  }

  test("a server preset writes no file of a db collection, and the templates in place of both llms files", async () => {
    const { llms, full, files } = await built(sections, "bun")
    expect(files).toEqual(["/docs/intro.md"])
    expect(llms).toContain('export const raw = "body";')
    expect(llms).toContain(
      'export const sections = [{"title":"Guides","collection":"docs","entries":[{"collection":"docs","id":"intro","path":"/docs/intro","title":"Introduction","description":"First steps."}]},{"title":"Posts","collection":"posts","where":{"field":"title","operator":"<>","value":"Hidden"}}];',
    )
    expect(full).toBe('export default {"docs\\u0000intro":"# intro"};\n')
  })

  test("without a section over a db collection both llms files are written and the templates are empty", async () => {
    const { llms, full, files } = await built(sections.slice(0, 1), "bun")
    expect(files).toEqual(["/docs/intro.md", "/llms-full.txt", "/llms.txt"])
    expect(llms).toContain("export const sections = [];")
    expect(full).toBe("export default {};\n")
  })

  test("with @hamur/cms a server preset leaves both llms files to it, whatever the sections read; the static preset writes them", async () => {
    const served = await built(sections.slice(0, 1), "bun", {}, [cms()])
    expect(served.files).toEqual(["/docs/intro.md"])
    expect(served.llms).toContain('export const title = "Site";')
    expect(served.llms).toContain('"entries":[{"collection":"docs","id":"intro"')
    expect((await built([], "bun", {}, [cms()])).llms).toContain('export const title = "Site";')
    const written = await built(sections.slice(0, 1), "static", {}, [cms()])
    expect(written.files).toContain("/llms.txt")
    expect(written.llms).toContain("export const title = undefined;")
  })

  test("the static preset writes every file", async () => {
    const { llms, files } = await built(sections, "static")
    expect(files).toEqual(["/docs/faq.md", "/docs/intro.md", "/llms-full.txt", "/llms.txt"])
    expect(llms).toContain("export const sections = [];")
  })

  test("a row the static preset cannot write is left out of its file and of /llms-full.txt with a warning, and the rest is written", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    const rows = ["bad", "good"].map((id) =>
      entry(id, {
        collection: "posts",
        title: id,
        body: ["root", {}, ["p", {}, id === "bad" ? ["Not A Tag", {}] : ["u", {}, "good"]]],
      }),
    )
    try {
      const { files } = await built(sections, "static", {}, [], {
        ...read,
        read: async () => ({ ...entries, posts: rows }),
      })
      expect(files).toContain(rawPath(rows[1]!.path as string))
      expect(files).not.toContain(rawPath(rows[0]!.path as string))
      expect(files).toContain("/llms-full.txt")
      const lines = warn.mock.calls.map((call) => call.join(" ")).filter((line) => line.includes("left out"))
      expect(lines).toHaveLength(2)
      for (const output of [rawPath(rows[0]!.path as string), "/llms-full.txt"])
        expect(lines.join("\n")).toContain(
          `entry "posts/bad" is left out of ${output}: stringifyMarkdown: unknown node type "Not A Tag" at children[0].children[0]`,
        )
    } finally {
      warn.mockRestore()
    }
  })

  test.each(["llms.txt", "llms-full.txt"])(
    "public/%s beside a section over a db collection fails the build",
    async (name) => {
      await expect(built(sections, "bun", { [`public/${name}`]: "mine" })).rejects.toThrow(
        `public file /${name} comes from public/${name} and from emitPublicAsset`,
      )
    },
  )
})
