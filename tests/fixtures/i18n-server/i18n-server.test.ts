import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, linkPackages, type Fixture, type FixtureOptions } from "../../utils/app.ts"
import { cliEnv } from "../../utils/cli-env.ts"
import { stopProcess } from "../../utils/processes.ts"
import i18n from "../../../packages/i18n/src/index.ts"

const CLI = join(import.meta.dir, "../../../packages/hamur/bin/hamur.ts")

const html = { accept: "text/html" }

let fixture: Fixture
beforeAll(async () => {
  fixture = await buildFixture("i18n-server")
})
afterAll(() => fixture.close())

const locale = async (path: string, headers: Record<string, string> = {}) =>
  (await fixture.fetch(`/api/locale${path}`, { headers })).text()

describe("event.context.locale", () => {
  test("the default, ?locale, an unknown ?locale, the cookie and Accept-Language", async () => {
    expect(await locale("")).toBe("en")
    expect(await locale("?locale=fr")).toBe("fr")
    expect(await locale("?locale=xx")).toBe("en")
    expect(await locale("", { cookie: "hamur_locale=ar" })).toBe("ar")
    expect(await locale("", { "accept-language": "fr" })).toBe("fr")
  })

  test("the cookie wins over the header, ?locale over the cookie", async () => {
    expect(await locale("", { cookie: "hamur_locale=ar", "accept-language": "fr" })).toBe("ar")
    expect(await locale("?locale=fr", { cookie: "hamur_locale=ar" })).toBe("fr")
    expect(await locale("", { cookie: "hamur_locale=xx", "accept-language": "fr" })).toBe("fr")
  })

  test("a loader sees the page's locale, not the cookie's", async () => {
    const page = await fixture.fetch("/about", { headers: { ...html, cookie: "hamur_locale=fr" } })
    expect(await page.text()).toContain("<h1>About en</h1>")
    expect(await fixture.html("/fr/a-propos")).toContain("<h1>About fr</h1>")
  })
})

describe("useTranslation", () => {
  const save = async (language?: string) =>
    (
      await fixture.fetch("/api/saved", { method: "POST", headers: language ? { "accept-language": language } : {} })
    ).json()

  test("a named translator leaves the request translator in its own locale", async () => {
    expect(await save("fr")).toEqual({ message: "Enregistré", french: "Enregistré", code: "fr" })
    expect(await save()).toEqual({ message: "Saved", french: "Enregistré", code: "fr" })
  })
})

describe("error pages", () => {
  test("a 404 under /fr/ renders French with lang fr-FR; elsewhere English", async () => {
    const fr = await fixture.fetch("/fr/nope", { headers: html })
    const page = await fr.text()
    expect(fr.status).toBe(404)
    expect(page).toContain("<h1>Page introuvable</h1>")
    expect(page).toContain('<html lang="fr-FR"')
    const en = await fixture.fetch("/nope", { headers: html })
    expect(en.status).toBe(404)
    expect(await en.text()).toContain("<h1>Page not found</h1>")
  })

  test("an error in a loader of a French page renders the error page in French", async () => {
    const response = await fixture.fetch("/fr/boom", { headers: html })
    expect(response.status).toBe(500)
    expect(await response.text()).toContain("<h1>Une erreur est survenue</h1>")
  })

  test("with site.url, an error page writes no canonical or hreflang, and a page that renders still does", async () => {
    const withSite = await buildFixture("i18n-server", {
      config: { site: { url: "https://example.com" } } as FixtureOptions["config"],
      prepare: (root) => writeFile(join(root, "app/pages/_not-found.ts"), `export default () => "<h1>Gone</h1>"\n`),
    })
    try {
      for (const path of ["/fr/boom", "/fr/nope", "/fr/blog"]) {
        const response = await withSite.fetch(path, { headers: html })
        expect(response.status, path).toBeGreaterThanOrEqual(400)
        const page = await response.text()
        expect(page, path).toContain('<html lang="fr-FR"')
        expect(page, path).not.toContain("canonical")
        expect(page, path).not.toContain("hreflang")
      }
      expect(await (await withSite.fetch("/fr/nope", { headers: html })).text()).toContain("<h1>Gone</h1>")
      expect(await withSite.html("/fr/a-propos")).toContain('rel="canonical" href="https://example.com/fr/a-propos"')
    } finally {
      await withSite.close()
    }
  })
})

describe("preferredLocaleList and preferredLocale", () => {
  const preferred = async (language?: string) =>
    (await fixture.fetch("/api/preferred", { headers: language ? { "accept-language": language } : {} })).json()

  test("q-values order the configured locales; no match gives an empty list", async () => {
    expect(await preferred("fr;q=0.8, en;q=0.9, de")).toEqual({ list: ["en", "fr"], first: "en" })
    expect(await preferred("de")).toEqual({ list: [], first: null })
    expect(await preferred()).toEqual({ list: [], first: null })
  })
})

describe("detect.redirect", () => {
  const fr = { ...html, "accept-language": "fr" }
  let all: Fixture
  beforeAll(async () => {
    all = await buildFixture("i18n-server", {
      config: { use: [i18n({ detect: { redirect: "all" } })] },
      prepare: async (root) => {
        await mkdir(join(root, "public"), { recursive: true })
        await writeFile(join(root, "public/logo.png"), "png")
      },
    })
  })
  afterAll(() => all.close())

  test('"root" leaves /about alone', async () => {
    expect((await fixture.fetch("/about", { headers: fr })).status).toBe(200)
  })

  test('"all" sends /about to /fr/a-propos, private and varying, query kept', async () => {
    const response = await all.fetch("/about?x=1", { headers: fr })
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/fr/a-propos?x=1")
    expect(response.headers.get("vary")).toContain("Accept-Language")
    expect(response.headers.get("cache-control")).toBe("private, no-store")
  })

  test('"all": no header, a cookie of the default and a prefixed path answer 200', async () => {
    expect((await all.fetch("/about", { headers: html })).status).toBe(200)
    expect((await all.fetch("/about", { headers: { ...fr, cookie: "hamur_locale=en" } })).status).toBe(200)
    expect((await all.fetch("/fr/a-propos", { headers: fr })).status).toBe(200)
  })

  test('"all" leaves /api, files, non-HTML requests and other methods alone', async () => {
    const language = { "accept-language": "fr" }
    expect((await all.fetch("/api/locale", { headers: { ...fr } })).status).toBe(200)
    expect((await all.fetch("/logo.png", { headers: fr })).status).toBe(200)
    expect((await all.fetch("/about", { headers: { ...language, accept: "application/json" } })).status).toBe(200)
    expect((await all.fetch("/about", { method: "POST", headers: fr })).status).not.toBe(302)
  })
})

describe("pages.blog.fr = false", () => {
  const withMode = (missingPage: "404" | "redirect" | "rewrite") =>
    buildFixture("i18n-server", {
      config: { site: { url: "https://example.com" }, use: [i18n({ missingPage })] } as FixtureOptions["config"],
    })

  test('"404" (the default) answers the French 404 page at /fr/blog, and /blog stays English', async () => {
    const response = await fixture.fetch("/fr/blog", { headers: html })
    expect(response.status).toBe(404)
    const page = await response.text()
    expect(page).toContain("<h1>Page introuvable</h1>")
    expect(page).toContain('<html lang="fr-FR"')
    expect(await fixture.html("/blog")).toContain("<h1>Blog</h1>")
  })

  test('"redirect" answers 302 to /blog with the query kept', async () => {
    const redirect = await withMode("redirect")
    try {
      const response = await redirect.fetch("/fr/blog?x=1", { headers: html, redirect: "manual" })
      expect(response.status).toBe(302)
      expect(response.headers.get("location")).toBe("/blog?x=1")
    } finally {
      await redirect.close()
    }
  })

  test('"rewrite" renders the English page at /fr/blog with lang en and the canonical of /blog', async () => {
    const rewritten = await withMode("rewrite")
    try {
      const response = await rewritten.fetch("/fr/blog", { headers: html })
      expect(response.status).toBe(200)
      const page = await response.text()
      expect(page).toContain("<h1>Blog</h1>")
      expect(page).toContain('<html lang="en"')
      expect(page).toContain('rel="canonical" href="https://example.com/blog"')
    } finally {
      await rewritten.close()
    }
  })

  test("hreflang of /blog lists no French alternate", async () => {
    const withSite = await withMode("404")
    try {
      const page = await withSite.html("/blog")
      expect(page).toContain('hreflang="ar-EG" href="https://example.com/ar/blog"')
      expect(page).toContain('hreflang="x-default" href="https://example.com/blog"')
      expect(page).not.toContain('hreflang="fr-FR"')
    } finally {
      await withSite.close()
    }
  })
})

describe("hamur dev", () => {
  let dir: string
  let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
  let origin: string
  let output = ""

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-fixture-i18n-server-dev-"))
    await cp(import.meta.dir, dir, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(dir)
    proc = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", "0"], {
      env: cliEnv(),
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const decoder = new TextDecoder()
    for (const stream of [proc.stdout, proc.stderr]) {
      void (async () => {
        for await (const chunk of stream) output += decoder.decode(chunk)
      })()
    }
    const end = Date.now() + 30_000
    while (!origin && Date.now() < end) {
      origin = output.match(/Local: (\S+)\/\n/)?.[1] ?? ""
      if (!origin) await Bun.sleep(100)
    }
    if (!origin) throw new Error(`the dev server did not start:\n${output}`)
  }, 40_000)

  afterAll(async () => {
    if (proc) await stopProcess(proc)
    await rm(dir, { recursive: true, force: true })
  })

  test("the locale middleware, useTranslation and the localized error pages run", async () => {
    expect(await (await fetch(`${origin}/api/locale`, { headers: { "accept-language": "fr" } })).text()).toBe("fr")
    const saved = await fetch(`${origin}/api/saved`, { method: "POST", headers: { "accept-language": "fr" } })
    expect(await saved.json()).toEqual({ message: "Enregistré", french: "Enregistré", code: "fr" })
    const fr = await fetch(`${origin}/fr/nope`, { headers: html })
    const page = await fr.text()
    expect(fr.status).toBe(404)
    expect(page).toContain("<h1>Page introuvable</h1>")
    expect(page).toContain('<html lang="fr-FR"')
    const en = await fetch(`${origin}/nope`, { headers: html })
    expect(en.status).toBe(404)
    expect(await en.text()).toContain("<h1>Page not found</h1>")
    const boom = await fetch(`${origin}/fr/boom`, { headers: html })
    expect(boom.status).toBe(500)
    expect(await boom.text()).toContain("<h1>Une erreur est survenue</h1>")
  })
})
