import { afterAll, beforeAll, describe, expect } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import {
  browserDescribe,
  browserTest,
  editFile,
  previewChanged,
  previewFixture,
  rebuild,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

type Started = Awaited<ReturnType<typeof previewFixture>>

const text = (page: Page, id: string) =>
  page.evaluate<string | null>("document.getElementById(" + JSON.stringify(id) + ")?.textContent ?? null")
const waitText = (page: Page, id: string, expected: string) =>
  page.waitFor(
    () => text(page, id),
    (value) => value === expected,
    "#" + id + ' to read "' + expected + '"',
  )
const skewLine = (entry: { text: string }) => entry.text.includes("409")

browserDescribe("version skew", () => {
  describe("server-islands-html · an island the next build lacks", () => {
    let server: Started | undefined
    beforeAll(async () => {
      server = await previewFixture("server-islands-html", "skew-409", (root) =>
        editFile(root, "hamur.config.ts", (config) =>
          config.replace("experimental:", "skewProtection: { keep: 1 }, experimental:"),
        ),
      )
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "skew-409", origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest(
      "a client navigation of build A whose island build B lacks loads the target URL as a document once, with no error page",
      target,
      async (page) => {
        await page.goto("/")
        await waitText(page, "user", "Signed in as Ada")

        await rm(join(server!.root, "app/server-islands/Greeting.ts"))
        await writeFile(
          join(server!.root, "app/pages/greeting.ts"),
          [
            "export default function GreetingPage(): string {",
            '  return `<article><h1 id="moved">Greeting moved</h1><a id="to-home" href="/">Home</a></article>`;',
            "}",
            "",
          ].join("\n"),
        )
        await rebuild(server!, "server-islands-html")

        const documents = page.documents.length
        await page.evaluate("document.getElementById('to-greeting').click()")
        await waitText(page, "moved", "Greeting moved")
        await Bun.sleep(1_500)
        expect(page.documents.length).toBe(documents + 1)
        expect(page.documents.at(-1)).toBe(server!.origin + "/greeting")
        expect(page.requests.filter((url) => new URL(url).pathname === "/_hamur/islands/Greeting")).toHaveLength(1)
        expect(await page.path()).toBe("/greeting")
        expect(page.problems(skewLine)).toEqual([])
      },
    )
  })

  describe("conformance-html · skewProtection.keep 1", () => {
    const PROBE = "app/lib/skew-probe.ts"
    const probeModule = (marker: string) => "export const marker = " + JSON.stringify(marker) + ";\n"
    const FILES: Record<string, string> = {
      [PROBE]: probeModule("skew-first"),
      "app/plugins/skew-probe.client.ts": [
        'import { definePlugin } from "hamur/app";',
        "",
        "export default definePlugin(() => {",
        '  (globalThis as { __skewProbe?: () => Promise<string> }).__skewProbe = () => import("../lib/skew-probe.ts").then((module) => module.marker, (error: Error) => "error:" + error.message);',
        "});",
        "",
      ].join("\n"),
    }
    let server: Started | undefined
    beforeAll(async () => {
      server = await previewChanged("html", "skew-keep", async (root) => {
        await editFile(root, "hamur.config.ts", (config) =>
          config.replace("app: {", "skewProtection: { keep: 1 }, app: {"),
        )
        for (const [path, content] of Object.entries(FILES)) {
          await mkdir(dirname(join(root, path)), { recursive: true })
          await writeFile(join(root, path), content)
        }
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "skew-keep", origin: () => server!.origin, output: () => server?.output() ?? "" }
    const probe = (page: Page) => page.evaluate<string>("window.__skewProbe()")
    const recorded = (page: Page) => page.evaluate<unknown[]>('JSON.parse(sessionStorage.getItem("k49") ?? "[]")')

    browserTest(
      "after build 2 is served, a tab of build 1 loads its lazy chunk with no chunk error, and build 2 keeps build 1's entry",
      target,
      async (page) => {
        const { entry } = (await Bun.file(join(server!.root, ".output/server/manifest.json")).json()) as {
          entry: string
        }
        await page.goto("/")
        await page.waitForPage("Home", "/")

        await writeFile(join(server!.root, PROBE), probeModule("skew-second"))
        await rebuild(server!, "conformance-html")
        expect(existsSync(join(server!.root, ".output/public", entry))).toBe(true)
        expect((await fetch(server!.origin + entry)).status).toBe(200)

        const documents = page.documents.length
        expect(await probe(page)).toBe("skew-first")
        await Bun.sleep(500)
        expect(page.documents.length).toBe(documents)
        expect(await recorded(page)).toEqual([])
        expect(page.problems()).toEqual([])

        await page.goto("/")
        await page.waitForPage("Home", "/")
        expect(await probe(page)).toBe("skew-second")
      },
    )
  })
})
