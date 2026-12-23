import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, serveOutput, type Fixture } from "../../utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const CDN = "https://cdn.test/_hamur/"

const importMap = (html: string) =>
  (JSON.parse(/<script type="importmap"[^>]*>(.*?)<\/script>/s.exec(html)![1]!) as { imports: Record<string, string> })
    .imports
const links = (html: string, rel: string) =>
  [...html.matchAll(new RegExp(`<link rel="${rel}" href="([^"]+)"([^>]*)>`, "g"))].map(([, href, rest]) => ({
    href: href!,
    rest: rest!,
  }))
const entry = (html: string) => /<script type="module" src="([^"]+)"([^>]*)><\/script>/.exec(html)!
const logo = (html: string) => /<img id="logo" src="([^"]+)"/.exec(html)![1]!

/** The served URLs of the document the server writes: what `HAMUR_APP_CDN_URL` moves. */
function documentURLs(html: string): string[] {
  return [
    ...Object.values(importMap(html)),
    ...links(html, "modulepreload").map((link) => link.href),
    ...links(html, "stylesheet").map((link) => link.href),
    entry(html)[1]!,
  ]
}

const withConfig = (source: string) => async (root: string) =>
  void (await Bun.write(join(root, "hamur.config.ts"), source))

describe('app.cdnURL "https://cdn.test/"', () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = await buildFixture("cdn")
  }, 120_000)
  afterAll(() => fixture.close())

  test("the import map, preloads, stylesheet links, entry and an imported PNG start at the CDN, and the scripts carry crossorigin", async () => {
    const html = await fixture.html("/")
    const urls = documentURLs(html)
    expect(urls.length).toBeGreaterThan(3)
    for (const url of urls) expect(url).toStartWith(CDN)
    expect(links(html, "stylesheet")).not.toHaveLength(0)
    for (const link of links(html, "modulepreload")) expect(link.rest).toContain('crossorigin="anonymous"')
    expect(entry(html)[2]).toContain('crossorigin="anonymous"')
    expect(logo(html)).toMatch(/^https:\/\/cdn\.test\/_hamur\/logo-[0-9a-z]+\.png$/)
    const manifest = (await Bun.file(join(fixture.root, ".output/server/manifest.json")).json()) as {
      publicPath: string
    }
    expect(manifest.publicPath).toBe(CDN)
  })

  test("public files and routes stay on app.baseURL", async () => {
    expect(await (await fixture.fetch("/robots.txt")).text()).toBe("User-agent: *\n")
    expect(await fixture.html("/about")).toContain("Hello from the read")
    expect(await fixture.html("/")).toContain('href="/about"')
  })

  test("the build's files are still under .output/public, where the CDN is filled from", async () => {
    const html = await fixture.html("/")
    for (const url of documentURLs(html))
      expect(await Bun.file(join(fixture.root, ".output/public", new URL(url).pathname)).exists()).toBe(true)
  })

  test("HAMUR_APP_CDN_URL at server start moves the URLs the server writes; asset URLs in the bundles keep the build's", async () => {
    const served = await serveOutput(fixture.root, "bun", { HAMUR_APP_CDN_URL: "https://b.test/" })
    try {
      const html = await (await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })).text()
      for (const url of documentURLs(html)) expect(url).toStartWith("https://b.test/_hamur/")
      expect(logo(html)).toStartWith(CDN)
    } finally {
      await served.stop()
    }
  }, 60_000)

  test("an empty HAMUR_APP_CDN_URL serves the files from the app's own base", async () => {
    const served = await serveOutput(fixture.root, "bun", { HAMUR_APP_CDN_URL: "" })
    try {
      const html = await (await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })).text()
      for (const url of documentURLs(html)) expect(url).toStartWith("/_hamur/")
      const file = await fetch(`${served.origin}${entry(html)[1]}`)
      expect(file.status).toBe(200)
    } finally {
      await served.stop()
    }
  }, 60_000)

  test("a HAMUR_APP_CDN_URL that is not an absolute URL fails the start", async () => {
    await expect(serveOutput(fixture.root, "bun", { HAMUR_APP_CDN_URL: "cdn" })).rejects.toThrow(
      'HAMUR_APP_CDN_URL must be an absolute URL such as "https://cdn.example.com/" (got "cdn")',
    )
  }, 60_000)
})

describe("app.cdnURL with server.csp: {}", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = await buildFixture("cdn", {
      prepare: withConfig(
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", app: { cdnURL: "https://cdn.test/" }, server: { csp: {} } }));\n`,
      ),
    })
  }, 120_000)
  afterAll(() => fixture.close())

  test("the CDN origin is in each file directive of the policy", async () => {
    const response = await fixture.fetch("/", { headers: { accept: "text/html" } })
    const policy = response.headers.get("content-security-policy")!
    const directives = new Map(
      policy
        .split(";")
        .map((part) => part.trim().split(/\s+/))
        .map(([name, ...values]) => [name!, values]),
    )
    for (const name of ["default-src", "script-src", "script-src-elem", "style-src", "style-src-elem", "img-src"])
      expect(directives.get(name)).toContain("https://cdn.test")
    expect(directives.get("object-src")).toEqual(["'none'"])
  })
})

describe("experimental.runtimeBaseURL", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = await buildFixture("cdn", {
      prepare: withConfig(
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun", experimental: { runtimeBaseURL: true }, routeRules: { "/about": { prerender: true } } }));\n`,
      ),
    })
  }, 120_000)
  afterAll(() => fixture.close())

  test("HAMUR_APP_BASE_URL moves routes, links, the document's files and the payload's base; files stay answered under the build's base", async () => {
    const served = await serveOutput(fixture.root, "bun", { HAMUR_APP_BASE_URL: "/docs/" })
    try {
      const response = await fetch(`${served.origin}/docs/`, { headers: { accept: "text/html" } })
      expect(response.status).toBe(200)
      const html = await response.text()
      expect(html).toContain("<h1>Home</h1>")
      expect(html).toContain('href="/docs/about"')
      for (const url of documentURLs(html)) expect(url).toStartWith("/docs/_hamur/")
      const payload = /<script[^>]*id="__hamur_payload"[^>]*>(.*?)<\/script>/s.exec(html)![1]!
      expect(payload).toContain("baseURL")
      expect(payload).toContain("/docs/")
      const file = entry(html)[1]!
      expect((await fetch(`${served.origin}${file}`)).status).toBe(200)
      expect((await fetch(`${served.origin}${file.slice("/docs".length)}`)).status).toBe(200)
      expect(logo(html)).toStartWith("/_hamur/")
      expect((await fetch(`${served.origin}${logo(html)}`)).status).toBe(200)
      expect((await fetch(`${served.origin}/docs/robots.txt`)).status).toBe(200)
    } finally {
      await served.stop()
    }
  }, 60_000)

  test("a page prerendered under the build's base renders on demand under HAMUR_APP_BASE_URL", async () => {
    expect(await Bun.file(join(fixture.root, ".output/public/about/index.html")).text()).toContain('href="/"')
    const served = await serveOutput(fixture.root, "bun", { HAMUR_APP_BASE_URL: "/docs/" })
    try {
      const html = await (await fetch(`${served.origin}/docs/about`, { headers: { accept: "text/html" } })).text()
      expect(html).toContain("Hello from the read")
      expect(html).toContain('href="/docs/"')
      expect(/<script[^>]*id="__hamur_payload"[^>]*>(.*?)<\/script>/s.exec(html)![1]!).toContain("/docs/")
    } finally {
      await served.stop()
    }
  }, 60_000)

  test("a HAMUR_APP_BASE_URL that is not a path fails the start", async () => {
    await expect(serveOutput(fixture.root, "bun", { HAMUR_APP_BASE_URL: "docs" })).rejects.toThrow(
      'HAMUR_APP_BASE_URL must be a path such as "/docs/" (got "docs")',
    )
  }, 60_000)
})
