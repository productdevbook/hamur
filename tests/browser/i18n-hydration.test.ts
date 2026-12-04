import { afterAll, beforeAll, describe, expect } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT } from "./runner.ts"
import { writeDoorFiles } from "../utils/app.ts"

const LIBRARIES = ["html", "preact", "react", "solid", "svelte", "vue"]
const LOCALES = [
  { path: "/", language: "en" },
  { path: "/fr", language: "fr-FR" },
  { path: "/ar", language: "ar-EG" },
]
const AT = Date.UTC(2026, 0, 2, 23, 30)
const OPTIONS = { dateStyle: "medium", timeStyle: "short", timeZone: "Pacific/Auckland" }

/** A host whose ICU prints differently from Chrome's, as Apple's ICU does under Bun on macOS. */
const HOST_ICU = `import { definePlugin } from "hamur/server";

const Original = Intl.DateTimeFormat;
class HostDateTimeFormat extends Original {
  format(value) {
    const text = super.format(value).replace(/, |\\u060c /g, " at ");
    return this.resolvedOptions().locale.startsWith("ar") ? text.replace(/ /g, "\\u00a0") : text;
  }
}
Intl.DateTimeFormat = HostDateTimeFormat;

export default definePlugin(() => {});
`

const LATE_AT = Date.UTC(2026, 5, 1, 8, 15)

/** A React page whose only d() renders inside a Suspense boundary that resolves after the shell is streamed. */
const LATE_PAGE = `import { Suspense, use, useState } from "react";
import { useI18n } from "@hamur/i18n/react";

const load = () => new Promise<number>((resolve) => setTimeout(() => resolve(${LATE_AT}), 50));

function Late({ promise }: { promise: Promise<number> }) {
  const { d } = useI18n();
  return <p>{\`Late: \${d(use(promise), { dateStyle: "medium", timeStyle: "short" })}\`}</p>;
}

export default function LatePage() {
  const [promise] = useState(load);
  return (
    <main>
      <h1>Late</h1>
      <Suspense fallback={<p>Loading</p>}>
        <Late promise={promise} />
      </Suspense>
    </main>
  );
}
`

const decode = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")

async function servedDateLine(origin: string, path: string): Promise<string> {
  const html = await (await fetch(new URL(path, origin), { headers: { accept: "text/html" } })).text()
  const line = html.match(/<div id="__hamur">[\s\S]*?<p>([\s\S]*?)<\/p>/)?.[1]?.replace(/<!--[\s\S]*?-->/g, "")
  if (line === undefined) throw new Error(`No date line in the server HTML of ${path}`)
  return decode(line)
}

browserDescribe("d() hydrates from the server's text", () => {
  for (const library of LIBRARIES) {
    describe(`i18n-${library} · a host ICU that differs from Chrome's`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = { label: `${library}-c1094`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewFixture(`i18n-${library}`, "c1094", async (root) => {
          await writeDoorFiles(root, { "plugin host-icu": HOST_ICU })
          if (library === "react") await writeFile(join(root, "app/pages/late.tsx"), LATE_PAGE)
        })
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "the hydrated page keeps the server's d() text with no mismatch; a client navigation prints Chrome's",
        target,
        async (page) => {
          for (const { path, language } of LOCALES) {
            const served = await servedDateLine(target.origin(), path)
            const label = `i18n-${library} ${path}`
            await page.goto(path)
            await Bun.sleep(300)
            expect(await page.evaluate<string>("document.body.textContent"), `${label}: the hydrated body`).toContain(
              served,
            )
            const chrome = await page.evaluate<string>(
              `new Intl.DateTimeFormat(${JSON.stringify(language)}, ${JSON.stringify(OPTIONS)}).format(${AT})`,
            )
            expect(chrome, `${label}: Chrome's own text differs from the host's`).not.toBe(
              served.slice(served.indexOf(": ") + 2),
            )
            expect(
              page.console.filter((entry) => /hydrat|mismatch/i.test(entry.text)),
              `${label}: hydration messages`,
            ).toEqual([])
            expect(page.problems(), `${label}: console problems`).toEqual([])
          }

          await page.goto("/")
          const documents = page.documents.length
          await page.click("Français")
          await page.waitForPage("Accueil", "/fr")
          const chrome = await page.evaluate<string>(
            `new Intl.DateTimeFormat("fr-FR", ${JSON.stringify(OPTIONS)}).format(${AT})`,
          )
          await page.waitFor(
            () => page.text(),
            (text) => text.split("\n").includes(`Date: ${chrome}`),
            `the line "Date: ${chrome}" after the navigation`,
          )
          expect(page.documents, `i18n-${library}: document requests after the click`).toHaveLength(documents)
          expect(page.problems(), `i18n-${library}: console problems after the navigation`).toEqual([])
        },
      )

      browserTest(
        "a client navigation inside one language prints Chrome's text, not the hard-loaded page's table",
        target,
        async (page) => {
          const served = await servedDateLine(target.origin(), "/about")
          await page.goto("/about")
          const documents = page.documents.length
          await page.evaluate(
            `(() => { const link = document.createElement("a"); link.href = "/"; link.textContent = "Same language home"; document.body.append(link); })()`,
          )
          await page.click("Same language home")
          await page.waitForPage("Home", "/")
          const chrome = `Date: ${await page.evaluate<string>(`new Intl.DateTimeFormat("en", ${JSON.stringify(OPTIONS)}).format(${AT})`)}`
          expect(chrome, `i18n-${library}: Chrome's own text differs from the host's`).not.toBe(served)
          await page.waitFor(
            () => page.text(),
            (text) => text.split("\n").includes(chrome),
            `the line "${chrome}" after the navigation to /`,
          )
          expect(page.documents, `i18n-${library}: document requests after the click`).toHaveLength(documents)
          expect(page.problems(), `i18n-${library}: console problems after the navigation`).toEqual([])
        },
      )

      if (library === "react") {
        browserTest(
          "a Suspense boundary streamed after the payload hydrates with the server's d() text from #__hamur_modules",
          target,
          async (page) => {
            const html = await (
              await fetch(new URL("/late", target.origin()), { headers: { accept: "text/html" } })
            ).text()
            const late = decode(html.match(/Late: ([^<]*)</)?.[1] ?? "")
            expect(late, "the streamed boundary's text").not.toBe("")
            expect(html, "the late entries follow the boundary").toContain('id="__hamur_modules"')
            expect(html.indexOf('id="__hamur_modules"'), "the tail script after the boundary").toBeGreaterThan(
              html.indexOf("Late: "),
            )
            await page.goto("/late")
            await page.waitFor(
              () => page.evaluate<string>("document.body.textContent"),
              (text) => text.includes(`Late: ${late}`) && !text.includes("Loading"),
              `the line "Late: ${late}"`,
            )
            await Bun.sleep(300)
            const chrome = await page.evaluate<string>(
              `new Intl.DateTimeFormat("en", ${JSON.stringify(OPTIONS)}).format(${LATE_AT})`,
            )
            expect(chrome, "Chrome's own text differs from the host's").not.toBe(late)
            expect(await page.evaluate<string>("document.body.textContent"), "the hydrated boundary").toContain(
              `Late: ${late}`,
            )
            expect(
              page.console.filter((entry) => /hydrat|mismatch/i.test(entry.text)),
              "hydration messages",
            ).toEqual([])
            expect(page.problems(), "console problems").toEqual([])
          },
        )
      }
    })
  }
})
