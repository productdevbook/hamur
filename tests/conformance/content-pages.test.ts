import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../utils/app.ts"

const LIBRARIES = ["react", "vue", "preact", "svelte", "solid", "html", "qwik"]
const PAGES = [
  { path: "/docs/intro", title: "Introduction", description: "First steps.", text: "Welcome to the docs." },
  { path: "/docs/guide/install", title: "Install Hamur", description: "Install it.", text: "Run the installer." },
]

const titleOf = (html: string) => html.match(/<title[^>]*>([^<]*)<\/title>/)?.[1]
const descriptionOf = (html: string) => html.match(/<meta\b(?=[^>]*\bname="description")[^>]*\bcontent="([^"]*)"/)?.[1]
const html = { headers: { accept: "text/html" } }

describe.each(LIBRARIES)("content-pages-%s · hamur generate", (library) => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture(`content-pages-${library}`, { preset: "static" })
  }, 120_000)

  afterAll(() => app.close())

  test("K107 · every page entry's path is written with its <title>, its description and its body", async () => {
    for (const page of PAGES) {
      const file = Bun.file(join(app.root, ".output/public", page.path, "index.html"))
      if (!(await file.exists())) throw new Error(`content-pages-${library}: hamur generate wrote no ${page.path}`)
      const written = await file.text()
      expect(titleOf(written)).toBe(page.title)
      expect(descriptionOf(written)).toBe(page.description)
      expect(written).toContain(page.text)
    }
  })

  test("K107 · a draft entry has no file", async () => {
    expect(await Bun.file(join(app.root, ".output/public/docs/secret/index.html")).exists()).toBe(false)
  })

  test("K107 · /missing answers the 404 page", async () => {
    expect((await app.fetch("/missing", html)).status).toBe(404)
  })
})

describe.each(LIBRARIES)("content-pages-%s · server", (library) => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture(`content-pages-${library}`)
  }, 120_000)

  afterAll(() => app.close())

  test("K107 · useContentPage renders the entry whose path is the route path and sets the head from its seo", async () => {
    for (const page of PAGES) {
      const response = await app.fetch(page.path, html)
      expect(response.status).toBe(200)
      const body = await response.text()
      expect(titleOf(body)).toBe(page.title)
      expect(descriptionOf(body)).toBe(page.description)
      expect(body).toContain(page.text)
    }
  })

  test("K107 · a path without an entry answers 404, a draft too", async () => {
    expect((await app.fetch("/missing", html)).status).toBe(404)
    expect((await app.fetch("/docs/missing", html)).status).toBe(404)
    expect((await app.fetch("/docs/secret", html)).status).toBe(404)
  })
})

describe.each(LIBRARIES)("content-pages-%s · app.trailingSlash always", (library) => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture(`content-pages-${library}`, {
      preset: "static",
      config: { app: { trailingSlash: "always" } },
    })
  }, 120_000)

  afterAll(() => app.close())

  test("K107 · every page entry is found under its path with the trailing slash, and written", async () => {
    for (const page of PAGES) {
      const file = Bun.file(join(app.root, ".output/public", page.path, "index.html"))
      if (!(await file.exists())) throw new Error(`content-pages-${library}: hamur generate wrote no ${page.path}`)
      const written = await file.text()
      expect(titleOf(written)).toBe(page.title)
      expect(written).toContain(page.text)
    }
  })
})

const MARKDOWN = "text/markdown; charset=utf-8"
const SOURCE = "tests/fixtures/content-pages-html/content/docs"

describe("content-pages-html · raw Markdown and llms.txt", () => {
  const check = async (app: Fixture) => {
    const intro = await Bun.file(join(import.meta.dir, "../..", SOURCE, "intro.md")).text()
    const raw = await app.fetch("/docs/intro.md")
    expect(raw.status).toBe(200)
    expect(raw.headers.get("content-type")).toBe(MARKDOWN)
    expect(await raw.text()).toBe(intro)
    expect((await app.fetch("/docs/secret.md")).status).toBe(404)
    expect((await app.fetch("/docs/missing.md")).status).toBe(404)
    const llms = await (await app.fetch("/llms.txt")).text()
    expect(llms).toStartWith("# Docs\n\n> The docs.\n\n## Pages\n\n")
    expect(llms).toContain("- [Introduction](https://example.com/docs/intro): First steps.")
    expect(llms).toContain("- [Install](https://example.com/docs/guide/install)")
    expect(llms).not.toContain("secret")
    const full = await (await app.fetch("/llms-full.txt")).text()
    expect(full).toContain("Welcome to the docs.")
    expect(full).toContain("Run the installer.")
    expect(full).toContain("\n\n---\n\n")
  }

  test("K108 · the static preset writes <path>.md equal to the source, llms.txt and llms-full.txt", async () => {
    const app = await buildFixture("content-pages-html", { preset: "static" })
    try {
      const source = await Bun.file(join(import.meta.dir, "../..", SOURCE, "guide/install.md")).text()
      expect(await Bun.file(join(app.root, ".output/public/docs/guide/install.md")).text()).toBe(source)
      expect(await Bun.file(join(app.root, ".output/public/llms.txt")).exists()).toBe(true)
      expect(await Bun.file(join(app.root, ".output/public/llms-full.txt")).exists()).toBe(true)
      expect(await Bun.file(join(app.root, ".output/public/docs/secret.md")).exists()).toBe(false)
    } finally {
      await app.close()
    }
  }, 120_000)

  test("K108 · the server answers <path>.md with the source and llms.txt with every page's URL", async () => {
    const app = await buildFixture("content-pages-html")
    try {
      await check(app)
    } finally {
      await app.close()
    }
  }, 120_000)
})
