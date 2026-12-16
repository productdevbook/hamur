import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createContext } from "../../../packages/hamur/src/build/context.ts"
import { buildModuleFixture, type TestApp } from "../../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../../utils/app.ts"
import { diagnostic } from "../../../packages/hamur/src/shared/diagnostics/index.ts"
import i18n from "../../../packages/i18n/src/index.ts"

const COPY_FILTER = (source: string) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source)

// A fixture has no node_modules of its own: the copy gets the workspace links an installed app has.
const appRoot = await mkdtemp(join(tmpdir(), "hamur-fixture-i18n-basic-"))
await cp(import.meta.dir, appRoot, { recursive: true, filter: COPY_FILTER })
await linkPackages(appRoot)
afterAll(() => rm(appRoot, { recursive: true, force: true }))

const root = (html: string) => html.match(/<div id="__hamur">([\s\S]*?)<\/div><script/)?.[1] ?? ""
const html = { accept: "text/html" }
const varies = (response: Response) => {
  const vary = response.headers.get("vary") ?? ""
  return vary.includes("Cookie") && vary.includes("Accept-Language")
}

describe("prefix_except_default", () => {
  let fixture: TestApp
  beforeAll(async () => {
    fixture = await buildModuleFixture(appRoot)
  })
  afterAll(() => fixture.close())

  test("GET / with Accept-Language fr answers 302 to /fr, private and varying", async () => {
    const response = await fixture.fetch("/", { headers: { ...html, "accept-language": "fr" }, redirect: "manual" })
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/fr")
    expect(varies(response)).toBe(true)
    expect(response.headers.get("cache-control")).toBe("private, no-store")
  })

  test("a cookie of the default locale, or no header, renders the English / with that vary", async () => {
    for (const headers of [{ cookie: "hamur_locale=en", "accept-language": "fr" }, {}]) {
      const response = await fixture.fetch("/", { headers: { ...html, ...headers }, redirect: "manual" })
      expect(response.status).toBe(200)
      expect(varies(response)).toBe(true)
      expect(root(await response.text())).toBe("<h1>Home</h1>")
    }
  })

  test("the query is kept", async () => {
    const response = await fixture.fetch("/?q=1", { headers: { ...html, "accept-language": "fr" }, redirect: "manual" })
    expect(response.headers.get("location")).toBe("/fr?q=1")
  })

  test("POST /, HEAD /about and /about are untouched", async () => {
    const post = await fixture.fetch("/", {
      method: "POST",
      headers: { ...html, "accept-language": "fr" },
      redirect: "manual",
    })
    expect(post.status).not.toBe(302)
    expect(varies(post)).toBe(false)
    for (const method of ["HEAD", "GET"]) {
      const about = await fixture.fetch("/about", {
        method,
        headers: { ...html, "accept-language": "fr" },
        redirect: "manual",
      })
      expect(about.status).toBe(200)
      expect(varies(about)).toBe(false)
    }
  })

  test("the copies render at their localized paths", async () => {
    expect(root(await fixture.html("/fr"))).toBe("<h1>Home</h1>")
    expect(root(await fixture.html("/ar/blog/x"))).toBe("<h1>Post <!-- -->x</h1>")
    expect(root(await fixture.html("/fr/parent/child"))).toBe("<section><h1>Parent</h1><p>Child</p></section>")
  })

  test("a loader sees event.context.locale from the URL only", async () => {
    expect(root(await fixture.html("/fr/a-propos"))).toBe("<h1>About <!-- -->fr</h1>")
    expect(root(await fixture.html("/ar/hawl"))).toBe("<h1>About <!-- -->ar</h1>")
    expect(root(await fixture.html("/about"))).toBe("<h1>About <!-- -->en</h1>")
    const withCookie = await fixture.fetch("/about", { headers: { ...html, cookie: "hamur_locale=fr" } })
    expect(root(await withCookie.text())).toBe("<h1>About <!-- -->en</h1>")
  })
})

describe("prefix", () => {
  let fixture: TestApp
  beforeAll(async () => {
    fixture = await buildModuleFixture(appRoot, { overrides: { use: [i18n({ strategy: "prefix" })] } })
  })
  afterAll(() => fixture.close())

  test("no header answers 200 with the locale root page", async () => {
    const response = await fixture.fetch("/", { headers: html, redirect: "manual" })
    expect(response.status).toBe(200)
    expect(varies(response)).toBe(true)
    const page = await response.text()
    expect(page).toContain('<meta http-equiv="refresh" content="0; url=/en">')
    for (const code of ["en", "fr", "ar"]) expect(page).toContain(`<a href="/${code}"`)
    expect(page).toContain("location.replace")
  })

  test("Accept-Language ar answers 302 to /ar; /about is no page", async () => {
    const response = await fixture.fetch("/", { headers: { ...html, "accept-language": "ar" }, redirect: "manual" })
    expect([response.status, response.headers.get("location")]).toEqual([302, "/ar"])
    expect((await fixture.fetch("/about", { headers: html })).status).toBe(404)
    expect(root(await fixture.html("/en/about"))).toBe("<h1>About <!-- -->en</h1>")
  })
})

describe("prefix with redirectToDefaultLocale", () => {
  let fixture: TestApp
  beforeAll(async () => {
    fixture = await buildModuleFixture(appRoot, {
      overrides: { use: [i18n({ strategy: "prefix", redirectToDefaultLocale: true })] },
    })
  })
  afterAll(() => fixture.close())

  test("no cookie and no usable Accept-Language answers 302 to /en, private and varying", async () => {
    for (const headers of [{}, { "accept-language": "de" }]) {
      const response = await fixture.fetch("/", { headers: { ...html, ...headers }, redirect: "manual" })
      expect([response.status, response.headers.get("location")]).toEqual([302, "/en"])
      expect(varies(response)).toBe(true)
      expect(response.headers.get("cache-control")).toBe("private, no-store")
    }
  })

  test("a target answers as without the option", async () => {
    const response = await fixture.fetch("/", { headers: { ...html, "accept-language": "ar" }, redirect: "manual" })
    expect([response.status, response.headers.get("location")]).toEqual([302, "/ar"])
  })
})

describe("prefix_and_default", () => {
  let fixture: TestApp
  beforeAll(async () => {
    fixture = await buildModuleFixture(appRoot, {
      overrides: { site: { url: "https://example.com" }, use: [i18n({ strategy: "prefix_and_default" })] },
    })
  })
  afterAll(() => fixture.close())

  test("/about and /en/about both answer 200 with the canonical at the unprefixed URL", async () => {
    for (const path of ["/about", "/en/about"]) {
      const response = await fixture.fetch(path, { headers: html })
      expect(response.status).toBe(200)
      const page = await response.text()
      expect(root(page)).toBe("<h1>About <!-- -->en</h1>")
      expect(page.match(/<link[^>]*rel="canonical"[^>]*>/g)).toHaveLength(1)
      expect(page).toContain('rel="canonical" href="https://example.com/about"')
      expect(page.match(/<link[^>]*hreflang="en"[^>]*>/)?.[0]).toContain('href="https://example.com/about"')
    }
  })

  test("the other locales stay prefixed and GET / redirects as under prefix_except_default", async () => {
    expect(root(await fixture.html("/fr/a-propos"))).toBe("<h1>About <!-- -->fr</h1>")
    const response = await fixture.fetch("/", { headers: { ...html, "accept-language": "fr" }, redirect: "manual" })
    expect([response.status, response.headers.get("location")]).toEqual([302, "/fr"])
  })
})

describe("detect.redirect false", () => {
  let fixture: TestApp
  beforeAll(async () => {
    fixture = await buildModuleFixture(appRoot, { overrides: { use: [i18n({ detect: { redirect: false } })] } })
  })
  afterAll(() => fixture.close())

  test("adds no middleware", async () => {
    const response = await fixture.fetch("/", { headers: { ...html, "accept-language": "fr" }, redirect: "manual" })
    expect(response.status).toBe(200)
    expect(varies(response)).toBe(false)
  })
})

test('a route rule "/": { prerender: true } logs the warning once', async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-fixture-i18n-basic-"))
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await cp(join(import.meta.dir), dir, { recursive: true, filter: COPY_FILTER })
    await linkPackages(dir)
    await createContext({ rootDir: dir, overrides: { routeRules: { "/": { prerender: true } } } })
    const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("is prerendered"))
    expect(lines).toEqual([
      "[hamur] " +
        diagnostic(
          { code: "HAMUR_W5832", message: 'i18n: "/" is prerendered, so detect.redirect "root" never runs for it' },
          {},
        ),
    ])
  } finally {
    warn.mockRestore()
    await rm(dir, { recursive: true, force: true })
  }
})
