import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, WAIT, type Page } from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

type Preview = Awaited<ReturnType<typeof previewFixture>>

const config = (appId: string, baseURL: string) =>
  "import { defineConfig } from " +
  DEFINE_CONFIG +
  '\nexport default defineConfig(() => ({ framework: "react", appId: ' +
  JSON.stringify(appId) +
  ", app: { baseURL: " +
  JSON.stringify(baseURL) +
  " } }));\n"

/** The inner HTML of the first `<tag …>` … last `</tag>` of `html`. */
function inner(html: string, tag: string): string {
  const open = html.indexOf("<" + tag)
  const start = html.indexOf(">", open) + 1
  return html.slice(start, html.lastIndexOf("</" + tag + ">"))
}

/** One document holding the head and body of each app's own page, in order. */
function combined(pages: string[]): string {
  return (
    "<!DOCTYPE html><html><head>" +
    pages.map((html) => inner(html, "head")).join("") +
    '</head><body><div style="position:absolute;top:0;width:1px;height:3000px"></div>' +
    pages.map((html) => inner(html, "body")).join("") +
    "</body></html>"
  )
}

const heading = (page: Page, rootId: string) =>
  page.evaluate<string>("document.querySelector(" + JSON.stringify("#" + rootId + " h1") + ")?.textContent ?? ''")
const hydrated = (page: Page, rootId: string) =>
  page.evaluate<boolean>(
    "(() => { const node = document.querySelector(" +
      JSON.stringify("#" + rootId + " main") +
      "); return !!node && Object.keys(node).some((key) => key.startsWith('__reactFiber')); })()",
  )

/** Clicks the link reading `text` inside `#rootId` with real mouse events. */
async function clickIn(page: Page, rootId: string, text: string): Promise<void> {
  const box = await page.waitFor(
    () =>
      page.evaluate<{ x: number; y: number } | null>(
        "(() => { const link = [...document.querySelectorAll(" +
          JSON.stringify("#" + rootId + " a") +
          ")].find((node) => node.textContent.trim() === " +
          JSON.stringify(text) +
          "); if (!link) return null; const rect = link.getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; })()",
      ),
    (value) => value !== null,
    "a link reading " + JSON.stringify(text) + " in #" + rootId,
  )
  const { x, y } = box!
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
  await page.session.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x,
    y,
    button: "left",
    buttons: 1,
    clickCount: 1,
  })
  await page.session.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x,
    y,
    button: "left",
    buttons: 0,
    clickCount: 1,
  })
}

const waitForPages = (page: Page, a: string, b: string, path: string) =>
  page.waitFor(
    async () => [await heading(page, "__a"), await heading(page, "__b"), await page.path()],
    ([seenA, seenB, at]) => seenA === a && seenB === b && at === path,
    "#__a showing " + a + ", #__b showing " + b + " at " + path,
  )

browserDescribe("appId", () => {
  describe('two builds of tests/fixtures/basic-react, appId "a" under /a/ and "b" under /b/, rendered into one page served at /a/', () => {
    let a: Preview | undefined
    let b: Preview | undefined
    let host: ReturnType<typeof Bun.serve> | undefined
    const target = {
      label: "multi-app",
      origin: () => "http://127.0.0.1:" + host!.port,
      output: () => (a?.output() ?? "") + (b?.output() ?? ""),
    }

    beforeAll(async () => {
      const [first, second] = await Promise.all([
        previewFixture("basic-react", "multi-app-a", (root) =>
          Bun.write(join(root, "hamur.config.ts"), config("a", "/a/")).then(() => {}),
        ),
        previewFixture("basic-react", "multi-app-b", (root) =>
          Bun.write(join(root, "hamur.config.ts"), config("b", "/b/")).then(() => {}),
        ),
      ])
      a = first
      b = second
      const html = combined(
        await Promise.all([
          fetch(first.origin + "/a/").then((answer) => answer.text()),
          fetch(second.origin + "/b/").then((answer) => answer.text()),
        ]),
      )
      host = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        async fetch(request) {
          const url = new URL(request.url)
          if (url.pathname === "/a/" && (request.headers.get("accept") ?? "").includes("text/html"))
            return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } })
          const app = url.pathname.startsWith("/a/") ? a : url.pathname.startsWith("/b/") ? b : undefined
          if (!app) return new Response("Not found", { status: 404 })
          const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer()
          const answer = await fetch(app.origin + url.pathname + url.search, {
            method: request.method,
            headers: request.headers,
            body,
            redirect: "manual",
          })
          // Bun's fetch decodes the body but keeps content-encoding, which the browser would decode again.
          const headers = new Headers(answer.headers)
          headers.delete("content-encoding")
          headers.delete("content-length")
          return new Response(answer.body, { status: answer.status, headers })
        },
      })
    }, SERVER_TIMEOUT)
    afterAll(() => host?.stop(true))

    browserTest(
      "both apps hydrate; a Link in #__a changes only its own page, and back restores it",
      target,
      async (page) => {
        const loaded = await page.session.send("Page.navigate", { url: target.origin() + "/a/" })
        if (loaded.errorText) throw new Error("Page.navigate /a/: " + loaded.errorText)
        await page.waitFor(
          () =>
            page.evaluate<boolean>(
              "document.readyState === 'complete' && Boolean(history.state?.aKey) && Boolean(history.state?.bKey)",
            ),
          Boolean,
          "both apps to stamp the history entry",
          WAIT,
        )
        await waitForPages(page, "Home", "Home", "/a/")
        expect([await hydrated(page, "__a"), await hydrated(page, "__b")]).toEqual([true, true])
        expect(await page.evaluate<string>("history.scrollRestoration")).toBe("auto")

        await clickIn(page, "__a", "About")
        await waitForPages(page, "About", "Home", "/a/about")

        await page.back()
        await waitForPages(page, "Home", "Home", "/a/")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a reload is at the position each app saved, and the browser's own restoration is on again after it",
      target,
      async (page) => {
        const started = (count: number) =>
          page.waitFor(
            () =>
              page.evaluate<boolean>(
                "document.readyState === 'complete' && Boolean(history.state?.aKey) && Boolean(history.state?.bKey)",
              ),
            (value) => value && page.documents.length === count,
            "both apps to stamp the history entry of document " + count,
            WAIT,
          )
        const loaded = await page.session.send("Page.navigate", { url: target.origin() + "/a/" })
        if (loaded.errorText) throw new Error("Page.navigate /a/: " + loaded.errorText)
        await started(1)
        await waitForPages(page, "Home", "Home", "/a/")
        await page.evaluate("scrollTo(0, 300)")
        await page.waitFor(
          () => page.evaluate<number>("scrollY"),
          (y) => y === 300,
          "the window to scroll",
          WAIT,
        )
        await page.session.send("Page.reload", {})
        await started(2)
        await page.waitFor(
          () => page.evaluate<string>("history.scrollRestoration"),
          (mode) => mode === "auto",
          "the mode to be given back",
          WAIT,
        )
        expect(await page.evaluate<number>("scrollY")).toBe(300)
        expect(
          await page.evaluate<boolean[]>("['a:scroll', 'b:scroll'].map((key) => sessionStorage.getItem(key) !== null)"),
        ).toEqual([true, true])
        expect(page.problems()).toEqual([])
      },
    )
  })
})
