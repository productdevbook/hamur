import { afterAll, beforeAll, describe, expect } from "bun:test"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFileAtomically,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const LIBRARIES = ["html", "preact", "react", "solid", "svelte", "vue"]
const MISMATCH = /mismatch|hydrat/i
const VALUES: Record<string, string> = {
  yaml: "Yaml title: alpha, beta",
  toml: "toml-name:8080",
  json5: "json5-name: 1,2,3",
  jsonc: "jsonc-name: 4,5,6",
  xml: "xml-title v2",
  txt: "Plain text notes",
}

const fromServer = (html: string, id: string) =>
  new RegExp(`<p id="${id}"[^>]*>([^<]*)</p>`).exec(html.replace(/<!--[\s\S]*?-->/g, ""))?.[1]
const fromDom = (page: Page, id: string) =>
  page.evaluate<string>(`document.getElementById(${JSON.stringify(id)}).textContent`)
const markdown = (page: Page) => page.evaluate<string>(`document.getElementById("md").innerHTML`)
const served = async (origin: string) => (await fetch(`${origin}/data`, { headers: { accept: "text/html" } })).text()

browserDescribe("Bun's data-file loaders in both bundles", () => {
  for (const library of LIBRARIES) {
    describe(`data-imports-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      beforeAll(async () => void (server = await previewFixture(`data-imports-${library}`, "c722")), SERVER_TIMEOUT)
      afterAll(() => void server?.stop())
      const target = { label: `${library}-c722`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest(
        "the server HTML and the hydrated page show every value of the seven files, without a mismatch",
        target,
        async (page) => {
          const html = await served(server!.origin)
          for (const [id, value] of Object.entries(VALUES)) expect(fromServer(html, id)).toBe(value)
          expect(html).toContain("<strong>bold</strong>")
          expect(html).toContain("Notes heading")
          await page.goto("/data")
          expect(await page.heading()).toBe("Data files")
          for (const [id, value] of Object.entries(VALUES)) expect(await fromDom(page, id)).toBe(value)
          const rendered = await markdown(page)
          expect(rendered).toContain("<strong>bold</strong>")
          expect(rendered).toContain("Notes heading")
          expect(page.console.filter((entry) => MISMATCH.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("a client navigation renders the values from the client bundle", target, async (page) => {
        await page.goto("/")
        await page.click("Data files")
        await page.waitForText("Yaml title: alpha, beta")
        expect(page.documents).toHaveLength(1)
        for (const [id, value] of Object.entries(VALUES)) expect(await fromDom(page, id)).toBe(value)
        expect(await markdown(page)).toContain("<strong>bold</strong>")
        expect(page.problems()).toEqual([])
      })
    })

    describe(`data-imports-${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof devFixture>> | undefined
      beforeAll(async () => void (server = await devFixture(`data-imports-${library}`, "c722-dev")), SERVER_TIMEOUT)
      afterAll(() => void server?.stop())
      const target = {
        label: `${library}-c722-dev`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "an edit of data.yaml shows in the server HTML and in the open page without a restart",
        target,
        async (page) => {
          await page.goto("/data")
          await page.waitForText("Yaml title: alpha, beta")
          for (const [id, value] of Object.entries(VALUES)) expect(await fromDom(page, id)).toBe(value)

          await page.evaluate("window.__beforeEdit = true")
          await editFileAtomically(server!.root, "app/data/data.yaml", (source) =>
            source.replace("Yaml title", "Yaml edited"),
          )
          await page.waitForText("Yaml edited: alpha, beta")
          expect(fromServer(await served(server!.origin), "yaml")).toBe("Yaml edited: alpha, beta")
          // The hot update shows the edit first; the server rebuild of a data file then reloads the page.
          await page.waitFor(
            () => page.evaluate<boolean>("window.__beforeEdit === undefined"),
            Boolean,
            "the document after the reload",
          )
          await page.settle()
          expect(await fromDom(page, "yaml")).toBe("Yaml edited: alpha, beta")
          expect(await fromDom(page, "toml")).toBe(VALUES.toml!)
          expect(page.problems()).toEqual([])
        },
        90_000,
      )
    })
  }
})
