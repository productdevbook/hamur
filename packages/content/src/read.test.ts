import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, writeDoorFiles, type Fixture, type FixtureOptions } from "../../../tests/utils/app.ts"

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

const SECRET = "The plan nobody outside may read."
const TIMEOUT = 120_000

const configOf = (guides: string) => `export default {
  collections: {
    guides: { type: "page", source: { include: "**/*.md", cwd: "guides", prefix: "/guides" }, ${guides} },
    news: { type: "page", source: { include: "**/*.md", cwd: "news", prefix: "/news" } },
  },
}
`
const page = (collection: string) => `import { ContentRenderer, useContentPage } from "@hamur/content/html"

export default function Page(): string {
  const page = useContentPage("${collection}")
  return \`<main>\${page ? ContentRenderer({ value: page }) : ""}</main>\`
}
`
const files = async (root: string, guides = 'read: "signedIn"') => {
  await Bun.write(join(root, "content.config.ts"), configOf(guides))
  await Bun.write(join(root, "content/guides/plan.md"), `# Plan\n\n${SECRET}\n`)
  await Bun.write(join(root, "content/news/hello.md"), "# Hello\n\nOpen to everyone.\n")
  await Bun.write(join(root, "app/pages/guides/[...slug].ts"), page("guides"))
  await Bun.write(join(root, "app/pages/news/[...slug].ts"), page("news"))
}

describe("a collection for readers who are signed in", () => {
  let app: Fixture
  let cookie: string

  beforeAll(async () => {
    app = await buildFixture("auth-html", {
      prepare: async (root) => {
        await files(root)
        await Bun.write(
          join(root, "hamur.config.ts"),
          `import auth from "@hamur/auth"
import content from "@hamur/content"
import { defineConfig } from "hamur"
import { memory } from "hamur/storage"

export default defineConfig(() => ({
  framework: "html",
  site: { url: "https://example.com" },
  use: [
    auth(),
    content({
      api: { rest: true },
      raw: true,
      clientQuery: "local",
      llms: {
        title: "T",
        sections: [
          { title: "Guides", collection: "guides" },
          { title: "News", collection: "news" },
        ],
      },
    }),
  ],
  routeRules: {
    "/guides/**": { swr: 60 },
    "/api/mine": { swr: 60 },
    "/api/titles": { swr: 60 },
    "/api/_content/**": { swr: 60 },
  },
  server: { allowedHosts: ["localhost"] },
  storage: { session: memory() },
}))
`,
        )
        await writeDoorFiles(root, {
          "GET /api/mine": `import { canReadCollection, queryCollection } from "@hamur/content/server"
export default async (event) => ({
  may: await canReadCollection(event, "guides"),
  titles: await queryCollection(event, "guides").select("title").all(),
  all: await queryCollection(event, "guides", { asApp: true }).count(),
})`,
          "GET /api/titles": `import { queryCollection } from "@hamur/content/query"
import { defineCachedFunction } from "hamur/server"
const titles = defineCachedFunction(() => queryCollection("guides").count(), { maxAge: 60, getKey: () => "titles" })
export default async () => ({ count: await titles() })`,
        })
      },
    })
    const login = await app.fetch("/login", { method: "POST" })
    cookie = login.headers.get("set-cookie")!.split(";")[0]!
  }, TIMEOUT)
  afterAll(() => app?.close())

  const open = async (path: string, as?: string) => {
    const response = await app.fetch(path, {
      headers: { accept: "text/html", ...(as ? { cookie: as } : {}) },
      redirect: "manual",
    })
    return { status: response.status, headers: response.headers, text: await response.text() }
  }

  test("a cached page sends a visitor to the login page for every address, and gives a signed-in reader the entry", async () => {
    for (let round = 0; round < 2; round++) {
      for (const path of ["/guides/plan", "/guides/none"]) {
        const visitor = await open(path)
        expect([visitor.status, visitor.headers.get("location")]).toEqual([
          302,
          `/login?redirect=${encodeURIComponent(path)}`,
        ])
        expect(visitor.headers.get("cache-control")).toBe("private, no-store")
      }
      const reader = await open("/guides/plan", cookie)
      expect([reader.status, reader.headers.get("cache-control")]).toEqual([200, "private, no-store"])
      expect(reader.text).toContain(SECRET)
      expect(reader.text).not.toContain('rel="alternate"')
      expect((await open("/guides/none", cookie)).status).toBe(404)
    }
    const news = await open("/news/hello")
    expect([news.status, news.text.includes('rel="alternate"')]).toEqual([200, true])
  })

  test("REST, a handler and a cached function answer each reader in turn, with their caches on", async () => {
    const json = async (path: string, as?: string) =>
      (await app.fetch(path, as ? { headers: { cookie: as } } : undefined)).json()
    for (let round = 0; round < 2; round++) {
      expect(await json("/api/_content/guides", cookie)).toHaveLength(1)
      expect(await json("/api/_content/guides")).toEqual([])
      expect(await json("/api/mine", cookie)).toMatchObject({ may: true, titles: [{ title: "Plan" }], all: 1 })
      expect(await json("/api/mine")).toEqual({ may: false, titles: [], all: 1 })
      expect(await json("/api/titles", cookie)).toEqual({ count: 1 })
      expect(await json("/api/titles")).toEqual({ count: 0 })
    }
  })

  test("the query endpoint gives a visitor no entries, or with signIn the 401 that a page turns into the login", async () => {
    const ask = (body: object, as?: string) =>
      app.fetch("/_hamur/content/query", {
        method: "POST",
        headers: { "content-type": "application/json", ...(as ? { cookie: as } : {}) },
        body: JSON.stringify({ collection: "guides", query: {}, ...body }),
      })
    expect(await (await ask({})).json()).toEqual([])
    expect((await ask({ signIn: true })).status).toBe(401)
    expect(await (await ask({ signIn: true }, cookie)).json()).toHaveLength(1)
  })

  test("no public file holds the text, the address or a copy of a closed entry", async () => {
    const dir = join(app.root, ".output/public")
    const names = (await readdir(dir, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
    const texts = await Promise.all(names.map((name) => Bun.file(name).text()))
    expect(names.filter((name) => name.endsWith("hello.md"))).toHaveLength(1)
    expect(names.filter((name) => name.endsWith("plan.md"))).toEqual([])
    expect(texts.filter((text) => text.includes(SECRET) || text.includes("/guides/plan"))).toEqual([])
    const llms = await open("/llms.txt")
    expect(llms.text).toContain("https://example.com/news/hello")
  })
})

describe("a build that cannot keep a collection closed stops", () => {
  test.each<[string, string, FixtureOptions]>([
    [
      'content.config.ts: collection "guides": read "signedIn" needs @hamur/auth; add auth() to use',
      'read: "signedIn"',
      {},
    ],
    [
      'content.config.ts: collection "guides": read "policy" needs @hamur/cms, whose policies decide it; add cms() to use',
      'read: "policy"',
      {},
    ],
    [
      'collection "guides" has read "signedIn", and the static preset writes files that everyone can read; build with a server preset, or set read "everyone"',
      'read: "signedIn"',
      { preset: "static" },
    ],
  ])(
    "%s",
    async (message, guides, options) => {
      const building = buildFixture("content-pages-html", {
        ...options,
        prepare: async (root) => {
          await files(root, guides)
          await Bun.write(
            join(root, "hamur.config.ts"),
            `import content from "@hamur/content"
import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "html", use: [content()] }))
`,
          )
        },
      })
      await expect(building).rejects.toThrow(message)
    },
    TIMEOUT,
  )
})
