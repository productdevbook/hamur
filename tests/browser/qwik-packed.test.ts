import { afterAll, beforeAll, expect } from "bun:test"
import { cp, unlink } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const QWIK_ADAPTER = join(import.meta.dir, "../../packages/adapter-qwik")

/** The adapter as `bun pm pack` ships it, its sources uncompiled, copied into the app's `node_modules`; the two pages prerendered. */
async function installPacked(root: string): Promise<void> {
  const installed = join(root, "node_modules/@hamur/adapter-qwik")
  await unlink(installed)
  await cp(QWIK_ADAPTER, installed, {
    recursive: true,
    filter: (source) => !/(^|[\\/])node_modules$|\.test\.tsx?$/.test(source),
  })
  await editFile(root, "hamur.config.ts", (source) =>
    source.replace(
      "export default defineConfig(() => ({",
      `export default defineConfig(() => ({\n  routeRules: { "/": { prerender: true }, "/about": { prerender: true } },`,
    ),
  )
}

/** Moves the pointer onto the link `selector` and waits for the client it starts. */
async function hover(page: Page, selector: string): Promise<void> {
  const { x, y } = await page.evaluate<{ x: number; y: number }>(`(() => {
    const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`)
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
  await page.waitFor(() => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"), Boolean, "the client to start")
}

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-packed", origin: () => server!.origin, output: () => server?.output() ?? "" }

browserDescribe("qwik · adapter installed with its sources", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-routing", "qwik-packed", installPacked)
  }, SERVER_TIMEOUT)
  afterAll(() => void server?.stop())

  browserTest(
    "a hover then a click on a link of a prerendered page navigates in the app, with no 404",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home page", "Route: /"])
      await hover(page, "#about-link")
      await page.click("About")
      await page.waitForLines(["About page", "Route: /about"], ["Home page"])
      expect(await page.path()).toBe("/about")
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
