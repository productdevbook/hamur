import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, writeDoorFiles, type Fixture, type FixtureOptions } from "../../../tests/utils/app.ts"
import content from "../../content/src/index.ts"
import seo from "./index.ts"
import { addBuildLogSink, type LogRecord } from "../../hamur/src/log/index.ts"
import { checkOwner, resolveLlms } from "./llms/options.ts"
import { markdownPath, pageOfMarkdown, pathBelow, prefersMarkdown } from "./llms/paths.ts"
import { llmsFullText, llmsText } from "./llms/text.ts"

const html = { accept: "text/html" }
const markdown = { accept: "text/markdown" }
const MARKDOWN_TYPE = "text/markdown; charset=utf-8"

describe("seo.llms options", () => {
  test("it is off by default and false; true and an object are on", () => {
    expect(resolveLlms(undefined)).toBeUndefined()
    expect(resolveLlms(false)).toBeUndefined()
    expect(resolveLlms(true)).toEqual({ exclude: [] })
    expect(resolveLlms({ title: "T", description: "D", exclude: ["/admin/**"] })).toEqual({
      title: "T",
      description: "D",
      exclude: ["/admin/**"],
    })
  })

  test("a wrong value fails with the key and the value", () => {
    expect(() => resolveLlms("yes")).toThrow('seo.llms must be a boolean or an object (got "yes")')
    expect(() => resolveLlms({ nope: 1 })).toThrow("seo.llms.nope is not an option")
    expect(() => resolveLlms({ title: "" })).toThrow('seo.llms.title must be a non-empty string (got "")')
    expect(() => resolveLlms({ description: 3 })).toThrow("seo.llms.description must be a non-empty string (got 3)")
    expect(() => resolveLlms({ exclude: "/a" })).toThrow(
      'seo.llms.exclude must be an array of route rule patterns (got "/a")',
    )
    expect(() => resolveLlms({ exclude: ["/a", "b"] })).toThrow(
      'seo.llms.exclude[1] must be a route rule pattern starting with "/"',
    )
  })

  test("content.llms set beside it fails with the exact message", () => {
    expect(() => checkOwner({ title: "Docs", sections: [] })).toThrow(
      "seo.llms and content.llms both serve /llms.txt; set one",
    )
    expect(() => checkOwner(undefined)).not.toThrow()
    expect(() => checkOwner(false)).not.toThrow()
  })
})

describe("paths", () => {
  test("a page path maps to <path>.md, / to /index.md, a trailing slash is dropped", () => {
    expect(markdownPath("/about")).toBe("/about.md")
    expect(markdownPath("/")).toBe("/index.md")
    expect(markdownPath("/docs/")).toBe("/docs.md")
  })

  test("a .md path maps back to its page", () => {
    expect(pageOfMarkdown("/about.md")).toBe("/about")
    expect(pageOfMarkdown("/index.md")).toBe("/")
    expect(pageOfMarkdown("/a/b.md")).toBe("/a/b")
    expect(pageOfMarkdown("/about")).toBeUndefined()
    expect(pageOfMarkdown("/.md")).toBeUndefined()
  })

  test("Accept names text/markdown with a higher quality than text/html, or no text/html", () => {
    expect(prefersMarkdown("text/markdown")).toBe(true)
    expect(prefersMarkdown("text/markdown, text/html;q=0.5")).toBe(true)
    expect(prefersMarkdown("text/markdown;q=0.9, text/html")).toBe(false)
    expect(prefersMarkdown("text/html, text/markdown")).toBe(false)
    expect(prefersMarkdown("text/html,application/xhtml+xml,*/*;q=0.8")).toBe(false)
    expect(prefersMarkdown("*/*")).toBe(false)
    expect(prefersMarkdown("text/markdown;q=0")).toBe(false)
    expect(prefersMarkdown(null)).toBe(false)
  })

  test("pathBelow strips app.baseURL", () => {
    expect(pathBelow("/app/about", "/app/")).toBe("/about")
    expect(pathBelow("/app", "/app/")).toBe("/")
    expect(pathBelow("/other", "/app/")).toBeUndefined()
    expect(pathBelow("/about", "/")).toBe("/about")
  })
})

describe("the llmstxt.org layout", () => {
  test("llms.txt has the title, the quoted description, ## Pages and one line per page", () => {
    expect(
      llmsText({ title: "Example", description: "An example\nsite." }, [
        { title: "Home", url: "https://example.com/", description: "The home page." },
        { title: "A [b] page", url: "https://example.com/b" },
      ]),
    ).toBe(
      "# Example\n\n> An example site.\n\n## Pages\n\n- [Home](https://example.com/): The home page.\n- [A \\[b\\] page](https://example.com/b)\n",
    )
  })

  test("without a description there is no quote line", () => {
    expect(llmsText({ title: "Example" }, [])).toBe("# Example\n\n## Pages\n")
  })

  test("llms-full.txt joins the pages by a rule", () => {
    expect(llmsFullText(["# A\n\none\n", "# B\n\ntwo\n"])).toBe("# A\n\none\n\n---\n\n# B\n\ntwo\n")
  })
})

async function build(
  options: FixtureOptions = {},
  env: Record<string, string | undefined> = {},
): Promise<{ fixture: Fixture; logs: string[] }> {
  const logs: string[] = []
  const remove = addBuildLogSink({
    write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
  })
  const before = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]))
  for (const [name, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  try {
    return { fixture: await buildFixture("seo-llms", options), logs }
  } finally {
    remove()
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

describe("seo-llms on a server preset", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (await build()).fixture
  })
  afterAll(() => fixture.close())

  test("/llms.txt is text/markdown with the site's name and description, then one line per indexable page", async () => {
    const response = await fixture.fetch("/llms.txt", { headers: html })
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe(MARKDOWN_TYPE)
    const text = await response.text()
    expect(text.startsWith("# Example\n\n> An example site.\n\n## Pages\n\n- [")).toBe(true)
    expect(text).toMatch(/^- \[Home[^\]]*\]\(https:\/\/example\.com\/\): The home page\.$/m)
    expect(text).toMatch(/^- \[About[^\]]*\]\(https:\/\/example\.com\/about\): About the site\.$/m)
    expect(text).toMatch(/^- \[Example\]\(https:\/\/example\.com\/plain\): An example site\.$/m)
  })

  test("a page under a noindex route rule and a page with a robots noindex meta are left out", async () => {
    const text = await (await fixture.fetch("/llms.txt", { headers: html })).text()
    expect(text).not.toContain("/admin")
    expect(text).not.toContain("/hidden")
  })

  test("/llms-full.txt holds the Markdown of every listed page, joined by a rule", async () => {
    const response = await fixture.fetch("/llms-full.txt", { headers: html })
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe(MARKDOWN_TYPE)
    const text = await response.text()
    expect(text).toContain("# Home\n\nWelcome to [the about page](https://example.com/about).")
    expect(text).toContain("# About\n\nWe make **things**.")
    expect(text).toContain("# Plain\n\nNo main here.")
    expect(text).toContain("\n\n---\n\n")
    expect(text).not.toContain("Footer text")
    expect(text).not.toContain("Admin")
  })

  test("GET /about.md answers the Markdown of <main>, whose first line is # About", async () => {
    const response = await fixture.fetch("/about.md")
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe(MARKDOWN_TYPE)
    expect(await response.text()).toBe("# About\n\nWe make **things**. ![Logo](https://example.com/logo.png)\n")
  })

  test("/index.md is /, and a page without <main> answers its app root", async () => {
    expect((await (await fixture.fetch("/index.md")).text()).startsWith("# Home\n")).toBe(true)
    expect(await (await fixture.fetch("/plain.md")).text()).toBe("# Plain\n\nNo main here.\n")
  })

  test("/about with Accept: text/markdown answers the same Markdown, with Vary: Accept", async () => {
    const response = await fixture.fetch("/about", { headers: markdown })
    expect(response.headers.get("content-type")).toBe(MARKDOWN_TYPE)
    expect(response.headers.get("vary")).toContain("Accept")
    expect((await response.text()).startsWith("# About\n")).toBe(true)
    const preferred = await fixture.fetch("/about", { headers: { accept: "text/markdown, text/html;q=0.5" } })
    expect(preferred.headers.get("content-type")).toBe(MARKDOWN_TYPE)
  })

  test("the HTML answer of /about carries Vary: Accept, also when Accept prefers HTML", async () => {
    for (const accept of ["text/html", "text/html, text/markdown", "text/markdown;q=0.5, text/html"]) {
      const response = await fixture.fetch("/about", { headers: { accept } })
      expect(response.headers.get("content-type"), accept).toContain("text/html")
      expect(response.headers.get("vary"), accept).toContain("Accept")
      expect(await response.text(), accept).toContain("<h1>About</h1>")
    }
  })

  test("a redirect is passed on, and a missing page keeps its status with the converted body", async () => {
    const moved = await fixture.fetch("/old.md", { redirect: "manual" })
    expect([301, 302, 307, 308]).toContain(moved.status)
    expect(moved.headers.get("location")).toContain("/about")
    const missing = await fixture.fetch("/nope.md")
    expect(missing.status).toBe(404)
    expect(missing.headers.get("content-type")).toBe(MARKDOWN_TYPE)
  })

  test("a content.raw file answers <path>.md before the converter", async () => {
    const response = await fixture.fetch("/docs/intro.md")
    expect(response.status).toBe(200)
    const text = await response.text()
    expect(text.startsWith("---\ntitle: Introduction\n")).toBe(true)
    expect(text).toContain("Welcome to the docs.")
  })
})

describe("the Markdown of a request", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (
      await build({
        prepare: async (root) => {
          await writeDoorFiles(root, {
            "GET /files/:name": `export default (event) => new Response("file " + event.params.name)`,
            "GET /api/time": "export default () => ({ now: 1 })",
          })
          await writeFile(
            join(root, "app/pages/search.ts"),
            'import { useRoute } from "@hamur/adapter-html"\nexport default () => `<main><p>Found ${useRoute().query.q}</p></main>`\n',
          )
        },
      })
    ).fixture
  })
  afterAll(() => fixture.close())

  test("a server route keeps a path that ends in .md, and gets no Markdown of its own", async () => {
    const file = await fixture.fetch("/files/readme.md")
    expect([file.status, await file.text()]).toEqual([200, "file readme.md"])
    const time = await fixture.fetch("/api/time.md")
    expect(time.status).toBe(404)
    expect((await (await fixture.fetch("/about.md")).text()).startsWith("# About\n")).toBe(true)
  })

  test("the page is rendered with the query of the request", async () => {
    expect(await (await fixture.fetch("/search?q=one", { headers: markdown })).text()).toBe("Found one\n")
    expect(await (await fixture.fetch("/search.md?q=a\\b")).text()).toContain("Found a")
  })
})

test("the Markdown of a page under an access rule is as protected as the page", async () => {
  const basicAuth = { username: "admin", password: "a-literal-password" }
  const { fixture } = await build({
    config: {
      prerender: { routes: ["/about", "/plain"] },
      routeRules: {
        "/about": { basicAuth },
        "/docs/intro": { basicAuth },
        "/plain": { ipRestriction: { deny: ["0.0.0.0/0", "::/0"] } },
      },
    } as never,
  })
  try {
    for (const path of ["/about.md", "/docs/intro.md", "/plain.md", "/llms-full.txt"]) {
      const text = await (await fixture.fetch(path)).text()
      for (const secret of ["We make", "Welcome to the docs.", "No main here."])
        expect(text, path).not.toContain(secret)
    }
  } finally {
    await fixture.close()
  }
})

test("the Markdown of a page is rendered for the visitor who asks, and kept by no cache", async () => {
  const { fixture } = await build({
    config: {
      server: { requestIP: { xForwardedFor: true } },
      routeRules: {
        "/about": { basicAuth: { username: "admin", password: "a-literal-password" } },
        "/plain": { ipRestriction: { allow: ["192.0.2.0/24"] } },
      },
    } as never,
  })
  try {
    const authorization = `Basic ${btoa("admin:a-literal-password")}`
    const admits: Array<[string, Record<string, string>, string]> = [
      ["/about.md", { authorization }, "# About"],
      ["/plain.md", { "x-forwarded-for": "192.0.2.7" }, "# Plain"],
    ]
    for (const [path, headers, text] of admits) {
      const admitted = await fixture.fetch(path, { headers })
      expect([admitted.status, admitted.headers.get("cache-control")], path).toEqual([200, "private, no-store"])
      expect(await admitted.text(), path).toContain(text)
    }
    const refused = await fixture.fetch("/about.md")
    expect([refused.status, refused.headers.get("www-authenticate")?.startsWith("Basic ")]).toEqual([401, true])
    expect((await fixture.fetch("/plain.md", { headers: { "x-forwarded-for": "198.51.100.7" } })).status).toBe(403)
  } finally {
    await fixture.close()
  }
})

describe("a request path that names another host", () => {
  test("never reaches the network and falls through to the app", async () => {
    const { fixture } = await build()
    const real = globalThis.fetch
    const calls: string[] = []
    globalThis.fetch = ((input: RequestInfo | URL) => {
      calls.push(String(input instanceof Request ? input.url : input))
      return Promise.reject(new Error("network"))
    }) as typeof fetch
    try {
      for (const [path, accept] of [
        ["//evil.example/page.md", "text/html"],
        ["//evil.example/page", "text/markdown"],
        ["/%2F%2Fevil.example/x.md", "text/html"],
        ["/%2F%2Fevil.example/x", "text/markdown"],
        ["///evil.example/page.md", "text/html"],
      ] as const) {
        const response = await fixture.fetch(`http://localhost${path}`, { headers: { accept } })
        if (response.headers.get("content-type") === MARKDOWN_TYPE) expect(response.status, path).toBe(404)
      }
      expect(calls).toEqual([])
    } finally {
      globalThis.fetch = real
      await fixture.close()
    }
  })

  test("render refuses a target that is not one app path", async () => {
    const { isAppPath } = await import("./server/render.ts")
    for (const bad of ["//evil.example/x", "https://evil.example/x", "evil", "/\\evil.example", "/a\nb"])
      expect(isAppPath(bad), bad).toBe(false)
    expect(isAppPath("/%2F%2Fevil.example/x")).toBe(true)
    expect(isAppPath("/about")).toBe(true)
    expect(isAppPath("/about?q=a\\b")).toBe(true)
  })
})

describe("seo.llms options", () => {
  test("title, description and exclude shape the file", async () => {
    const { fixture } = await build({
      config: { use: [seo({ llms: { title: "Mine", description: "Custom.", exclude: ["/plain"] } })] },
    })
    try {
      const text = await (await fixture.fetch("/llms.txt", { headers: html })).text()
      expect(text.startsWith("# Mine\n\n> Custom.\n\n## Pages\n\n")).toBe(true)
      expect(text).not.toContain("/plain")
      expect(text).toContain("https://example.com/about")
      expect(await (await fixture.fetch("/llms-full.txt", { headers: html })).text()).not.toContain("# Plain")
    } finally {
      await fixture.close()
    }
  })

  test("seo.llms: false serves neither file, no Markdown and no Vary", async () => {
    const { fixture } = await build({ config: { use: [seo({ llms: false })] } })
    try {
      expect((await fixture.fetch("/llms.txt", { headers: html })).status).toBe(404)
      expect((await fixture.fetch("/llms-full.txt", { headers: html })).status).toBe(404)
      const about = await fixture.fetch("/about.md")
      expect(about.headers.get("content-type")).not.toBe(MARKDOWN_TYPE)
      const page = await fixture.fetch("/about", { headers: markdown })
      expect(page.headers.get("content-type")).toContain("text/html")
      expect(page.headers.get("vary") ?? "").not.toContain("Accept")
    } finally {
      await fixture.close()
    }
  })

  test("seo.llms with content.llms fails the build", async () => {
    await expect(
      build({
        config: {
          use: [
            seo({ llms: true }),
            content({ raw: true, llms: { title: "Docs", sections: [{ title: "Pages", collection: "docs" }] } }),
          ],
        },
      }),
    ).rejects.toThrow("seo.llms and content.llms both serve /llms.txt; set one")
  })

  test("a wrong value is a build error naming the key", async () => {
    await expect(build({ config: { use: [seo({ llms: "yes" as never })] } })).rejects.toThrow(
      'seo.llms must be a boolean or an object (got "yes")',
    )
  })

  test("a public/llms.txt wins and the module logs it", async () => {
    const { fixture, logs } = await build({
      prepare: async (root) => {
        await Bun.write(join(root, "public/llms.txt"), "# Own\n")
      },
    })
    try {
      expect(await (await fixture.fetch("/llms.txt", { headers: html })).text()).toBe("# Own\n")
      expect(
        logs.filter((line) => line === "[seo] public/llms.txt exists; @hamur/seo serves no /llms.txt"),
      ).toHaveLength(1)
    } finally {
      await fixture.close()
    }
  })

  test("the list is read from the sitemap whether or not the module serves /sitemap.xml", async () => {
    const { fixture } = await build({ config: { use: [seo({ llms: true, sitemap: false })] } })
    try {
      expect((await fixture.fetch("/sitemap.xml", { headers: html })).status).toBe(404)
      expect(await (await fixture.fetch("/llms.txt", { headers: html })).text()).toContain("https://example.com/about")
    } finally {
      await fixture.close()
    }
  })

  test("without site.url both files answer 500 and name the key", async () => {
    const { fixture } = await build(
      {
        prepare: async (root) => {
          const file = join(root, "hamur.config.ts")
          await writeFile(file, (await readFile(file, "utf8")).replace(/^\s*site: \{ url: "[^"]*", /m, "  site: { "))
        },
      },
      { HAMUR_SITE_URL: undefined },
    )
    try {
      for (const path of ["/llms.txt", "/llms-full.txt"]) {
        const response = await fixture.fetch(path, { headers: html })
        expect(response.status, path).toBe(500)
        expect(await response.text(), path).toBe(
          "@hamur/seo: /llms.txt needs site.url (set site.url or HAMUR_SITE_URL)",
        )
      }
    } finally {
      await fixture.close()
    }
  })
})

describe("a static preset other than static", () => {
  test("cloudflare-pages-static writes llms.txt and llms-full.txt beside the pages", async () => {
    const { fixture } = await build({ preset: "cloudflare-pages-static" })
    try {
      const file = (name: string) => readFile(join(fixture.root, ".output/public", name), "utf8")
      expect(await file("llms.txt")).toContain("https://example.com/about")
      expect(await file("llms-full.txt")).toContain("# About")
      expect(await file("about.md")).toBe("# About\n\nWe make **things**. ![Logo](https://example.com/logo.png)\n")
    } finally {
      await fixture.close()
    }
  })
})

describe("the static preset", () => {
  test("writes llms.txt, llms-full.txt and <path>.md beside every page, and keeps a content source", async () => {
    const { fixture } = await build({ preset: "static" })
    try {
      const file = (name: string) => readFile(join(fixture.root, ".output/public", name), "utf8")
      expect(await file("about.md")).toBe("# About\n\nWe make **things**. ![Logo](https://example.com/logo.png)\n")
      expect((await file("index.md")).startsWith("# Home\n")).toBe(true)
      expect(await file("plain.md")).toBe("# Plain\n\nNo main here.\n")
      expect(await file("llms.txt")).toContain("https://example.com/about")
      expect(await file("llms-full.txt")).toContain("# About")
      expect((await file("docs/intro.md")).startsWith("---\ntitle: Introduction\n")).toBe(true)
    } finally {
      await fixture.close()
    }
  })
})
