import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFile,
  editFileAtomically,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const COUNTER = "app/components/counter.ts"
const TEMPLATE = "app/components/counter.html"
const STYLE = "app/components/counter.css"
const VERSION = /template [\w-]+/
const COLOR = `getComputedStyle(document.querySelector(".version")).color`
const NG05 = /NG0?5\d\d/

type Server = Awaited<ReturnType<typeof devFixture>>

const target = (label: string, server: () => Server | undefined) => ({
  label,
  origin: () => server()!.origin,
  output: () => server()?.output() ?? "",
})

async function countTo(page: Page, count: number): Promise<void> {
  for (let n = 0; n < count; n++) {
    await page.click(`Count ${n}`)
    await page.waitForText(`Count ${n + 1}`)
  }
}

const serverHtml = (server: Server, path: string) =>
  fetch(new URL(path, server.origin)).then((response) => response.text())

async function waitForServer(page: Page, server: Server, path: string, text: string): Promise<void> {
  await page.waitFor(
    () => serverHtml(server, path),
    (html) => html.includes(text),
    `"${text}" in the server HTML of ${path}`,
  )
}

/** A template-only or style-only edit keeps state through Angular's update module; a class edit reloads. */
browserDescribe("angular HMR", () => {
  describe("angular-hmr · dev", () => {
    let server: Server | undefined
    beforeAll(async () => void (server = await devFixture("angular-hmr", "hmr")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const dev = target("angular-hmr", () => server)

    browserTest(
      "a template-only edit shows the new template, keeps Count 3 and requests no document",
      dev,
      async (page) => {
        await page.goto("/")
        await page.evaluate("window.__hamurMarker = 1")
        await countTo(page, 3)

        await editFile(server!.root, TEMPLATE, (source) => source.replace(VERSION, "template v2"))
        await page.waitForLines(["template v2", "Count 3"])
        expect(await page.evaluate("window.__hamurMarker")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.requests.some((url) => new URL(url).pathname === "/@ng/component")).toBe(true)
        await waitForServer(page, server!, "/", "template v2")
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a style-only edit applies the new style, keeps Count 3 and requests no document",
      dev,
      async (page) => {
        await page.goto("/")
        await page.evaluate("window.__hamurMarker = 1")
        await countTo(page, 3)

        await editFile(server!.root, STYLE, (source) => source.replace(/rgb\([^)]*\)/, "rgb(200, 100, 50)"))
        await page.waitFor(
          () => page.evaluate<string>(COLOR),
          (color) => color === "rgb(200, 100, 50)",
          "the new color",
        )
        expect((await page.text()).split("\n")).toContain("Count 3")
        expect(await page.evaluate("window.__hamurMarker")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a page at /blog/post receives the update", dev, async (page) => {
      await page.goto("/blog/post")
      await countTo(page, 2)

      await editFile(server!.root, TEMPLATE, (source) => source.replace(VERSION, "template post"))
      await page.waitForLines(["Post", "template post", "Count 2"])
      expect(page.documents).toHaveLength(1)
      expect(page.requests.some((url) => new URL(url).pathname === "/@ng/component")).toBe(true)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "a document load after a template edit shows it and hydrates with no NG05xx error",
      dev,
      async (page) => {
        await editFile(server!.root, TEMPLATE, (source) => source.replace(VERSION, "template loaded"))
        await waitForServer(page, server!, "/", "template loaded")

        await page.goto("/")
        await page.waitForLines(["template loaded", "Count 0"])
        await countTo(page, 1)
        expect(page.console.filter((entry) => NG05.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("a class edit reloads the document and runs the new class", dev, async (page) => {
      await page.goto("/")
      await countTo(page, 1)
      await page.evaluate("window.__hamurMarker = 1")

      await editFile(server!.root, COUNTER, (source) => source.replace("n + 1", "n + 2"))
      await page.waitFor(
        async () => page.documents.length,
        (count) => count > 1,
        "a reload after the class edit",
      )
      await page.settle()
      await page.waitForText("Count 0")
      expect(await page.evaluate("window.__hamurMarker ?? null")).toBeNull()
      await page.click("Count 0")
      await page.waitForText("Count 2")
    })

    browserTest(
      "a template error shows in the overlay with file, line, column and NG8002; the fix renders the page again",
      dev,
      async (page) => {
        const good = await Bun.file(join(server!.root, TEMPLATE)).text()
        await page.goto("/")

        await editFileAtomically(server!.root, TEMPLATE, (source) => `${source.trimEnd()}\n<div [foo]="1"></div>\n`)
        await page.waitFor(
          () => fetch(`${server!.origin}/_hamur/shell`).then((response) => response.status),
          (status) => status === 500,
          "the failed client build",
        )
        await page.session.send("Page.reload", {})
        const overlay = await page.waitFor(
          () =>
            page.evaluate<string>(
              `(() => { const overlay = document.querySelector("bun-hmr"); return overlay && getComputedStyle(overlay).display === "block" ? overlay.shadowRoot?.textContent ?? "" : "" })()`,
            ),
          (text) => text.includes("NG8002"),
          "Bun's overlay with the template error",
        )
        expect(overlay).toMatch(/app\/components\/counter\.html\(\d+,\d+\): error NG8002/)

        await page.evaluate(`history.replaceState(null, "")`)
        await Bun.write(join(server!.root, TEMPLATE), good)
        await page.waitFor(
          () => page.evaluate<boolean>(`document.readyState === "complete" && Boolean(history.state?.hamurKey)`),
          Boolean,
          "the hydrated page after the fix",
        )
        await page.waitForText("Home")
        const version = good.match(VERSION)![0]
        await page.waitForText(version)
      },
    )
  })

  describe("angular-hmr · app.baseURL /app/", () => {
    let server: Server | undefined
    beforeAll(
      async () =>
        void (server = await devFixture("angular-hmr", "hmr-base", async (root) => {
          await Bun.write(
            join(root, "hamur.config.ts"),
            `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "angular", app: { baseURL: "/app/" } }))\n`,
          )
        })),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())
    const dev = target("angular-hmr-base", () => server)

    browserTest(
      "/app/blog/post receives a template edit from /app/@ng/component and keeps Count 2",
      dev,
      async (page) => {
        await page.goto("/app/blog/post")
        await page.evaluate("window.__hamurMarker = 1")
        await countTo(page, 2)

        await editFile(server!.root, TEMPLATE, (source) => source.replace(VERSION, "template based"))
        await page.waitForLines(["template based", "Count 2"])
        expect(await page.evaluate("window.__hamurMarker")).toBe(1)
        expect(page.documents).toHaveLength(1)
        expect(page.requests.some((url) => new URL(url).pathname === "/app/@ng/component")).toBe(true)
        expect(page.problems()).toEqual([])
      },
    )
  })

  describe("angular-hmr · devServer.hmr false", () => {
    let server: Server | undefined
    beforeAll(
      async () =>
        void (server = await devFixture("angular-hmr", "hmr-off", async (root) => {
          await Bun.write(
            join(root, "hamur.config.ts"),
            `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "angular", devServer: { hmr: false } }))\n`,
          )
        })),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())
    const dev = target("angular-hmr-off", () => server)

    browserTest("a template edit reloads the document and the server and the page show it", dev, async (page) => {
      await page.goto("/")
      await page.evaluate("window.__hamurMarker = 1")

      await editFile(server!.root, TEMPLATE, (source) => source.replace(VERSION, "template off"))
      await page.waitFor(
        async () => page.documents.length,
        (count) => count > 1,
        "a reload after the template edit",
      )
      await page.settle()
      await page.waitForText("template off")
      expect(await page.evaluate("window.__hamurMarker ?? null")).toBeNull()
      expect(await serverHtml(server!, "/")).toContain("template off")
      expect(page.problems()).toEqual([])
    })
  })
})
