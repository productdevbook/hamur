import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { useNoPrefix } from "../utils/i18n-no-prefix.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const LIBRARIES = ["react", "vue", "preact", "svelte", "solid", "html", "angular"]
const PATHS = ["/", "/fr/a-propos", "/ar/hawl"]
const BOLD: Record<string, string> = {
  "/": "Hello <b>Ada</b>!",
  "/fr": "Bonjour <b>Ada</b> !",
  "/ar": "مرحبا <b>Ada</b>!",
}
const TIME_ZONE = "America/New_York"

const decode = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")

async function serverDateLine(origin: string, path: string): Promise<string> {
  const html = await (await fetch(new URL(path, origin), { headers: { accept: "text/html" } })).text()
  const line = html.match(/<div id="__hamur">[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1]?.replace(/<!--[\s\S]*?-->/g, "")
  if (line === undefined) throw new Error(`No date line in the server HTML of ${path}`)
  return decode(line)
}

async function inNewYork(page: Page): Promise<void> {
  await page.session.send("Emulation.setTimezoneOverride", { timezoneId: TIME_ZONE })
}

async function chunkWith(root: string, text: string): Promise<string> {
  const dir = join(root, ".output/public")
  for (const name of await readdir(dir, { recursive: true })) {
    if (name.endsWith(".js") && (await readFile(join(dir, name), "utf8")).includes(text)) return `/${name}`
  }
  throw new Error(`No client chunk under ${dir} holds ${JSON.stringify(text)}`)
}

browserDescribe("K54 · i18n", () => {
  for (const library of LIBRARIES) {
    describe(`i18n-${library} · built and previewed`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-k54`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`i18n-${library}`, "k54")
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest("a browser load hydrates with no mismatch and no second render", target, async (page) => {
        await inNewYork(page)
        for (const path of PATHS) {
          await page.goto(path)
          await Bun.sleep(300)
          const label = `i18n-${library} ${path}`
          expect(
            (await page.evaluate<number | undefined>("window.__k54Renders")) ?? 0,
            `${label}: renders of the page component`,
          ).toBe(library === "html" ? 0 : 1)
          expect(
            page.console.filter((entry) => /mismatch/i.test(entry.text)),
            `${label}: mismatch messages`,
          ).toEqual([])
          expect(page.problems(), `${label}: console problems`).toEqual([])
          expect(
            page.documents.filter((url) => new URL(url).pathname === path),
            `${label}: document requests`,
          ).toHaveLength(1)
        }
      })

      browserTest(`the browser in ${TIME_ZONE} shows the same d() text as the server HTML`, target, async (page) => {
        await inNewYork(page)
        for (const path of PATHS) {
          await page.goto(path)
          const label = `i18n-${library} ${path}`
          expect(
            await page.evaluate("Intl.DateTimeFormat().resolvedOptions().timeZone"),
            `${label}: browser time zone`,
          ).toBe(TIME_ZONE)
          const expected = await serverDateLine(target.origin(), path)
          const found =
            (await page.text()).split("\n").find((line) => line === expected) ?? (await page.text()).split("\n")
          expect(found, `${label}: browser text expected the server's line ${JSON.stringify(expected)}`).toBe(expected)
        }
        await page.goto("/fr/a-propos")
        const french = await serverDateLine(target.origin(), "/fr/a-propos")
        expect(french, "i18n-" + library + " /fr/a-propos: the Pacific/Auckland date, not New York's").toMatch(
          /^Date: 3 janv\. 2026\D+12:30$/,
        )
        expect((await page.text()).split("\n"), "i18n-" + library + " /fr/a-propos: the hydrated line").toContain(
          french,
        )
      })

      browserTest(
        't.rich("home.bold", { name: "Ada" }, { b }) renders <b>Ada</b> inside the sentence after hydration',
        target,
        async (page) => {
          for (const path of Object.keys(BOLD)) {
            await page.goto(path)
            await Bun.sleep(300)
            const line = await page.evaluate<string | null>(
              `[...document.querySelectorAll("main p")].map((node) => node.innerHTML).find((html) => html.includes("<b")) ?? null`,
            )
            expect(
              line?.replace(/<!--[\s\S]*?-->/g, "").replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, ""),
              `i18n-${library} ${path}: the rich line after hydration`,
            ).toBe(BOLD[path])
          }
        },
      )

      browserTest(
        'a Link to switchLocalePath("en") navigates on the client, requests the en chunk once and updates the text',
        target,
        async (page) => {
          const enChunk = await chunkWith(server!.root, "Hello from the loader")
          const requestsOf = () => page.requests.filter((url) => new URL(url).pathname === enChunk).length
          await inNewYork(page)
          await page.goto("/fr/a-propos")
          expect(
            await page.evaluate("document.documentElement.lang"),
            `i18n-${library} /fr/a-propos: lang before`,
          ).toBe("fr-FR")
          expect(requestsOf(), `i18n-${library} /fr/a-propos: requests for ${enChunk} before the click`).toBe(0)

          await page.click("English")
          await page.waitForPage("About", "/about")
          await Bun.sleep(300)
          expect(page.documents, `i18n-${library}: document requests`).toHaveLength(1)
          expect(requestsOf(), `i18n-${library} /about: requests for ${enChunk} after the click`).toBe(1)
          const browserLine = `Date: ${await page.evaluate<string>(`new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "Pacific/Auckland" }).format(Date.UTC(2026, 0, 2, 23, 30))`)}`
          expect(browserLine, `i18n-${library} /about: the Pacific/Auckland date`).toMatch(
            /^Date: Jan 3, 2026\D+12:30\sPM$/,
          )
          expect(
            (await page.text()).split("\n"),
            `i18n-${library} /about: text, formatted by the browser after a client navigation`,
          ).toContain(browserLine)
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems(), `i18n-${library}: console problems`).toEqual([])
        },
      )

      browserTest(
        '<Link to="/about"> on /fr keeps href="/fr/a-propos" after hydration and a click navigates without a document request',
        target,
        async (page) => {
          const hrefOf = () =>
            page.evaluate<string | null>(
              `[...document.querySelectorAll("a")].find((node) => node.textContent.trim() === "About us")?.getAttribute("href") ?? null`,
            )
          await page.goto("/fr")
          expect(await hrefOf(), `i18n-${library} /fr: href of the link to /about after hydration`).toBe("/fr/a-propos")
          await page.click("About us")
          await page.waitForPage("À propos", "/fr/a-propos")
          expect(page.documents, `i18n-${library}: document requests`).toHaveLength(1)
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems(), `i18n-${library}: console problems`).toEqual([])
        },
      )

      browserTest("the same navigation updates lang, dir and the canonical", target, async (page) => {
        await page.goto("/fr/a-propos")
        await page.click("English")
        await page.waitForPage("About", "/about")
        const head = () =>
          page.evaluate<Array<string | null>>(
            `[document.documentElement.lang, document.documentElement.dir, document.querySelector('link[rel=canonical]')?.href ?? null]`,
          )
        await page.waitFor(head, (value) => value[0] === "en", "lang to follow the navigation", 2_000).catch(() => {})
        expect(
          await head(),
          `i18n-${library} /about after a client navigation from /fr/a-propos: [lang, dir, canonical]`,
        ).toEqual(["en", "ltr", "https://k54.test/about"])
      })

      if (library !== "vue") return

      browserTest(
        "a load reads the locale through useTranslation(ctx) in the server HTML and after a client navigation to /fr",
        target,
        async (page) => {
          const served = async (path: string) =>
            decode(
              (
                await (await fetch(new URL(path, target.origin()), { headers: { accept: "text/html" } })).text()
              ).replace(/<!--[\s\S]*?-->/g, ""),
            )
          expect(await served("/load-locale"), "i18n-vue /load-locale: server HTML").toContain("<p>Locale: en</p>")
          expect(await served("/fr/load-locale"), "i18n-vue /fr/load-locale: server HTML").toContain(
            "<p>Locale: fr</p>",
          )

          await page.goto("/load-locale")
          await page.waitForText("Locale: en")
          await page.click("Français")
          await page.waitForPage("Load locale", "/fr/load-locale")
          await page.waitForText("Locale: fr")
          expect(page.documents, "i18n-vue: document requests").toHaveLength(1)
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems(), "i18n-vue: console problems").toEqual([])
        },
      )

      browserTest(
        'a serialization: "never" load reads the locale through useTranslation(ctx) at hydration',
        target,
        async (page) => {
          await page.goto("/fr/hydrate-locale")
          await page.waitForText("Locale: fr")
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems(), "i18n-vue /fr/hydrate-locale: console problems").toEqual([])
        },
      )
    })
  }

  for (const library of LIBRARIES) {
    describe(`i18n-${library} · no_prefix · built and previewed`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = {
        label: `${library}-k54-no-prefix`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      beforeAll(async () => {
        server = await previewFixture(`i18n-${library}`, "k54-no-prefix", useNoPrefix)
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        'app.i18n.setLocale("fr") writes the cookie, loads the locale and re-renders the page with no document request',
        target,
        async (page) => {
          await page.goto("/about")
          await page.waitForPage("About", "/about")
          expect(await page.evaluate("document.documentElement.lang"), `i18n-${library} /about: lang before`).toBe("en")
          await page.evaluate(`window.__k54SetLocale("fr")`)
          await page.waitForPage("À propos", "/about")
          const head = () => page.evaluate<string[]>(`[document.documentElement.lang, document.cookie]`)
          await page.waitFor(head, (value) => value[0] === "fr-FR", "lang to follow setLocale", 2_000).catch(() => {})
          const [lang, cookie] = await head()
          expect(
            [lang, cookie!.includes("hamur_locale=fr")],
            `i18n-${library} /about after setLocale: [lang, cookie]`,
          ).toEqual(["fr-FR", true])
          expect(page.documents, `i18n-${library}: document requests`).toHaveLength(1)
          expect(page.console.filter((entry) => /mismatch/i.test(entry.text))).toEqual([])
          expect(page.problems(), `i18n-${library}: console problems`).toEqual([])
        },
      )
    })
  }
})
