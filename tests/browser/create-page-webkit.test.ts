import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createPage, hasBrowser, setup } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { heading } from "./create-page.ts"
import { TEST_TIMEOUT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = process.platform === "darwin" && hasBrowser("webkit")

if (enabled) {
  const root = await mkdtemp(join(tmpdir(), "hamur-create-page-webkit-"))
  await cp(join(import.meta.dir, "../fixtures/conformance-react"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  // Unminified, so a render error's stack in the failure report names the real functions.
  setup({ rootDir: root, browser: true, overrides: { build: { minify: false } } })
  afterAll(() => rm(root, { recursive: true, force: true }))
}

// webkit has no DevTools events, so the page records its own uncaught errors and clicks for the failure report.
const RECORD = `(() => {
  const log = (window.__c884 = { errors: [], clicks: [] });
  const describe = (error, fallback) => (error && typeof error === "object" ? { string: String(error), name: error.name, message: error.message, stack: error.stack } : { string: String(error ?? fallback) });
  addEventListener("error", (event) => log.errors.push({ kind: "error", message: event.message, at: \`\${event.filename}:\${event.lineno}:\${event.colno}\`, ...describe(event.error, event.message) }));
  addEventListener("unhandledrejection", (event) => log.errors.push({ kind: "unhandledrejection", ...describe(event.reason) }));
  document.addEventListener("click", (event) => setTimeout(() => log.clicks.push({ target: event.target?.outerHTML?.slice(0, 120), defaultPrevented: event.defaultPrevented, isTrusted: event.isTrusted, href: location.href }), 0), true);
  return true;
})()`

const STATE = `({
  href: location.href,
  readyState: document.readyState,
  h1: document.querySelector("h1")?.textContent ?? null,
  h1s: [...document.querySelectorAll("h1")].map((node) => node.textContent),
  errorPage: [...document.querySelectorAll("main p")].map((node) => node.textContent),
  root: document.getElementById("__hamur")?.innerText ?? null,
  hydrated: Boolean(history.state && history.state.hamurKey),
  historyState: history.state,
  historyLength: history.length,
  links: [...document.querySelectorAll("a[href='/about']")].map((node) => node.outerHTML.slice(0, 160)),
  recorded: window.__c884 ?? null,
})`

test.skipIf(!enabled)(
  'webkit: createPage("/") hydrates with a clean console and takes a PNG screenshot',
  async () => {
    const page = await createPage("/", { backend: "webkit" })
    try {
      expect(await page.text("h1")).toBe("Home")
      const shot = await page.screenshot()
      expect([...new Uint8Array(await shot.arrayBuffer()).subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47])
      expect(page.problems()).toEqual([])
      expect(page.consoleMessages).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

;(enabled ? test : test.skip)(
  "webkit: createPage(\"/\") follows a[href='/about'] on the client with a clean console",
  async () => {
    const page = await createPage("/", { backend: "webkit" })
    try {
      expect(await page.text("h1")).toBe("Home")
      await page.evaluate(RECORD)
      await page.click("a[href='/about']")
      expect(await heading(page, "About")).toBe(true)
      expect(await page.text("h1")).toBe("About")
      expect(await page.evaluate("location.pathname")).toBe("/about")
      expect(() => page.requests).toThrow('hamur/test: page.requests needs backend "chrome" or "cdp"')
      expect(page.problems()).toEqual([])
      const shot = await page.screenshot()
      expect([...new Uint8Array(await shot.arrayBuffer()).subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47])
    } catch (error) {
      const state = await page.evaluate(STATE).catch((caught: unknown) => `(no page state: ${String(caught)})`)
      console.error(
        `webkit page state: ${JSON.stringify(state, null, 2)}\nconsoleMessages: ${JSON.stringify(page.consoleMessages, null, 2)}\nproblems: ${JSON.stringify(page.problems())}`,
      )
      throw error
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
