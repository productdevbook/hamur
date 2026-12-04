import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, openPage, SERVER_TIMEOUT } from "./runner.ts"

/** The body outside `<hamur-devtools>`, without the scripts and links whose dev bundle URLs differ per server. */
const SNAPSHOT = `[...document.body.children].filter((node) => !["HAMUR-DEVTOOLS", "HAMUR-INDICATOR", "SCRIPT", "LINK"].includes(node.tagName)).map((node) => node.outerHTML).join("\\n")`
const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`

const APP = `${TOOLBAR}.shadowRoot.querySelector('button[data-app="c855"]')`
const CANVAS = `${TOOLBAR}.shadowRoot.querySelector('div[data-app="c855"]')`

/** A module with a tab and an app sharing one view, and an RPC function that pushes back on the devtools channel. */
const MODULE = `import { addDevtoolsApp, addDevtoolsTab, defineModule, extendDevtoolsRpc, useDevChannel } from "hamur/kit";
export default defineModule({
  meta: { name: "c855" },
  setup() {
    const channel = useDevChannel();
    addDevtoolsTab({ name: "c855", title: "Probe", icon: "C", view: { type: "module", entry: "./devtools/view.ts" } });
    addDevtoolsApp({ name: "c855", title: "Ping", icon: "P", entry: "./devtools/view.ts" });
    extendDevtoolsRpc("c855:ping", (args: { text: string }) => {
      channel.send("c855:pong", { text: args.text }, "devtools");
      return "pong";
    });
  },
});
`
const VIEW = `import { defineDevtoolsApp } from "hamur/app";
export default defineDevtoolsApp({
  init(canvas, ctx) {
    const out = document.createElement("output");
    const ping = Object.assign(document.createElement("button"), { textContent: "Ping" });
    ping.onclick = async () => ctx.setBadge(String(await ctx.rpc("c855:ping", { text: "hi" })));
    canvas.append(ping, out);
    return ctx.on("c855:pong", (data) => void (out.textContent = (data as { text: string }).text));
  },
});
`

const withDevtools = async (root: string) => {
  const config = await Bun.file(join(root, "hamur.config.ts")).text()
  await Bun.write(
    join(root, "hamur.config.ts"),
    'import devtools from "@hamur/devtools";\nimport c855 from "./modules/c855.ts";\n' +
      config.replace('framework: "html",', 'framework: "html", modules: [devtools, c855],'),
  )
  await Bun.write(join(root, "modules/c855.ts"), MODULE)
  await Bun.write(join(root, "devtools/view.ts"), VIEW)
}

const withPages = async (root: string) => {
  await withDevtools(root)
  await Bun.write(join(root, "app/pages/docs/[...path].ts"), `export default () => "<main><h1>Docs</h1></main>";\n`)
}

/** One toolbar per page in a shadow root, the panel in its frame, and the app's DOM unchanged. Run on the html fixture only, to keep the browser jobs short. */
browserDescribe("devtools toolbar", () => {
  let server: Awaited<ReturnType<typeof dev>>
  let plain: Awaited<ReturnType<typeof dev>>
  beforeAll(async () => {
    ;[server, plain] = await Promise.all([dev("html", withPages), dev("html")])
  }, SERVER_TIMEOUT)
  afterAll(() => Promise.all([server?.stop(), plain?.stop()]))
  const target = { label: "devtools", origin: () => server.origin, output: () => server?.output() ?? "" }

  const plainTarget = { label: "devtools-plain", origin: () => plain.origin, output: () => plain?.output() ?? "" }

  browserTest(
    "with the toolbar the render-mode badge text is in the toolbar and no hamur-indicator is drawn",
    target,
    async (page) => {
      await page.goto("/")
      const text = await page.waitFor(
        () => page.evaluate<string>(`${TOOLBAR}?.shadowRoot.querySelector("[data-badge]")?.textContent ?? ""`),
        (value) => value.endsWith(" · request"),
        "the badge text in the toolbar",
      )
      expect(text).toMatch(/ · request$/)
      expect(await page.evaluate(`document.querySelectorAll("hamur-indicator").length`)).toBe(0)
    },
  )

  browserTest(
    "without the module one hamur-indicator in a shadow root shows the route and its mode",
    plainTarget,
    async (page) => {
      await page.goto("/")
      const text = await page.waitFor(
        () =>
          page.evaluate<string>(
            `document.querySelector("hamur-indicator")?.shadowRoot.querySelector("[data-text]")?.textContent ?? ""`,
          ),
        (value) => value.endsWith(" · request"),
        "the badge text",
      )
      expect(text).toMatch(/ · request$/)
      expect(await page.evaluate(`document.querySelectorAll("hamur-indicator").length`)).toBe(1)
    },
  )

  browserTest(
    "the page gets one hamur-devtools element, the shortcut opens the panel in its frame, and the app's DOM equals the page without the module",
    target,
    async (page) => {
      const bare = await (async () => {
        const other = await openPage(plain.origin)
        try {
          await other.goto("/")
          await other.waitFor(
            () => other.evaluate(`document.querySelector("h1")?.textContent`),
            (text) => text === "Home",
            "the plain page",
          )
          expect(await other.evaluate(`document.querySelectorAll("hamur-devtools").length`)).toBe(0)
          return await other.evaluate<string>(SNAPSHOT)
        } finally {
          await other.close()
        }
      })()

      await page.goto("/")
      await page.waitFor(
        () => page.evaluate(`document.querySelectorAll("hamur-devtools").length`),
        (count) => count === 1,
        "the toolbar",
      )
      expect(await page.evaluate(`${TOOLBAR}.shadowRoot !== null && ${TOOLBAR}.shadowRoot.mode === "open"`)).toBe(true)
      expect(await page.evaluate(`${FRAME} === null`)).toBe(true)
      expect(await page.evaluate<string>(SNAPSHOT)).toBe(bare)

      await page.evaluate(SHORTCUT)
      await page.waitFor(
        () =>
          page.evaluate(
            `${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? ${FRAME}.getAttribute("src") : null`,
          ),
        (src) => src === "/_hamur/devtools/",
        "the panel in the frame",
      )
      await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/c855"`)
      await page.waitFor(
        () => page.evaluate(`${FRAME}.contentDocument.querySelector('[data-view] button')?.textContent ?? ""`),
        (text) => text === "Ping",
        "the module tab's view in the panel",
      )
      expect(await page.evaluate(`document.querySelectorAll("iframe").length`)).toBe(0)
      expect(await page.evaluate<string>(SNAPSHOT)).toBe(bare)

      await page.evaluate(`${FRAME}.contentWindow.${SHORTCUT}`)
      await page.waitFor(
        () => page.evaluate(`${FRAME}.parentElement.hidden`),
        (hidden) => hidden === true,
        "the panel closed from inside",
      )
      expect(await page.evaluate(`typeof window.__hamur_devtools.toolbar.open`)).toBe("function")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a module's app button starts its view on the page, and its RPC call is answered and pushes back",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitFor(
        () => page.evaluate(`${APP}?.title ?? ""`),
        (title) => title === "Ping",
        "the app button",
      )
      await page.evaluate(`${APP}.click()`)
      await page.waitFor(
        () => page.evaluate(`${CANVAS}.querySelector("button")?.textContent ?? ""`),
        (text) => text === "Ping",
        "the app's view on its canvas",
      )
      await page.waitFor(
        () =>
          page.evaluate(`(${CANVAS}.querySelector("button").click(), ${CANVAS}.querySelector("output").textContent)`),
        (text) => text === "hi",
        "the RPC push",
      )
      await page.waitFor(
        () => page.evaluate(`${APP}.querySelector("[data-badge]").textContent`),
        (text) => text === "pong",
        "the badge set from the RPC result",
      )
      await page.evaluate(`${APP}.click()`)
      await page.waitFor(
        () => page.evaluate(`${CANVAS}.childElementCount`),
        (count) => count === 0,
        "the app torn down",
      )
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "the Overview tab shows the counts of api/overview and the page's Navigation Timing, and fetches only the dev server's api",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitFor(
        () => page.evaluate(`document.querySelectorAll("hamur-devtools").length`),
        (count) => count === 1,
        "the toolbar",
      )
      await page.evaluate(SHORTCUT)
      await page.waitFor(
        () => page.evaluate(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
        (found) => found === 1,
        "the panel",
      )
      await page.evaluate(`(() => {
      const frame = ${FRAME}.contentWindow;
      const seen = (frame.__fetched = []);
      const real = frame.fetch.bind(frame);
      frame.fetch = (input, init) => (seen.push(new URL(typeof input === "string" ? input : input.url, frame.location.href).pathname), real(input, init));
      frame.location.hash = "#/c855";
    })()`)
      await page.waitFor(
        () => page.evaluate<string>(`${FRAME}.contentDocument.querySelector('[data-view] button')?.textContent ?? ""`),
        (text) => text === "Ping",
        "another tab",
      )
      await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/overview"`)
      const COUNT = (name: string) =>
        `${FRAME}.contentDocument.querySelector('[data-count="${name}"]')?.textContent ?? ""`
      await page.waitFor(
        () => page.evaluate<string>(COUNT("pages")),
        (text) => /^\d+$/.test(text) && Number(text) > 0,
        "the counts",
      )
      const answer = (await (await fetch(`${server.origin}/_hamur/devtools/api/overview`)).json()) as {
        counts: Record<string, number | null>
        versions: Record<string, string | null>
      }
      for (const [name, value] of Object.entries(answer.counts))
        expect(await page.evaluate<string>(COUNT(name))).toBe(value === null ? "–" : String(value))
      expect(answer.versions.bun).toBe(Bun.version)
      expect(
        await page.evaluate<string>(`${FRAME}.contentDocument.querySelector('[data-version="bun"]').textContent`),
      ).toBe(Bun.version)
      const parent = await page.evaluate<Record<string, number>>(
        `(() => { const [entry] = performance.getEntriesByType("navigation"); return { responseStart: Math.round(entry.responseStart), domContentLoadedEventEnd: Math.round(entry.domContentLoadedEventEnd) }; })()`,
      )
      for (const key of ["responseStart", "domContentLoadedEventEnd"])
        expect(
          await page.evaluate<string>(`${FRAME}.contentDocument.querySelector('[data-timing="${key}"]').textContent`),
        ).toBe(`${parent[key]} ms`)
      const fetched = await page.evaluate<string[]>(`${FRAME}.contentWindow.__fetched`)
      expect(fetched).toContain("/_hamur/devtools/api/overview")
      for (const path of fetched) expect(path.startsWith("/_hamur/devtools/api/")).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "the Pages tab lists the routes, highlights the current match, runs the router's matcher on a typed path and navigates on a click",
    target,
    async (page) => {
      await page.goto("/")
      await page.waitFor(
        () => page.evaluate(`document.querySelectorAll("hamur-devtools").length`),
        (count) => count === 1,
        "the toolbar",
      )
      await page.evaluate(SHORTCUT)
      await page.waitFor(
        () => page.evaluate(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
        (found) => found === 1,
        "the panel",
      )
      await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/pages"`)
      const DOC = `${FRAME}.contentDocument`
      await page.waitFor(
        () => page.evaluate<number>(`${DOC}.querySelectorAll("tr[data-name]").length`),
        (count) => count > 3,
        "the route rows",
      )
      const table = (await (
        await fetch(`${server.origin}/_hamur/routes`, { headers: { accept: "application/json" } })
      ).json()) as { pages: Array<{ name: string; path: string }> }
      expect(await page.evaluate<number>(`${DOC}.querySelectorAll("tr[data-name]").length`)).toBe(table.pages.length)
      await page.waitFor(
        () => page.evaluate<string>(`${DOC}.querySelector("tr[data-current]")?.dataset.name ?? ""`),
        (name) => name === "index",
        "the current route highlighted",
      )
      await page.evaluate(
        `(() => { const doc = ${DOC}; const input = doc.querySelector('input[name="path"]'); input.value = "/docs/a/b"; doc.querySelector("form").requestSubmit(); })()`,
      )
      await page.waitFor(
        () => page.evaluate<string>(`${DOC}.querySelector("[data-result] [data-params]")?.textContent ?? ""`),
        (text) => text === 'path: ["a","b"]',
        "the matcher's params",
      )
      expect(await page.evaluate<string>(`${DOC}.querySelector("[data-result] li").dataset.route`)).toBe("docs-path")
      await page.evaluate(`${DOC}.querySelector('tr[data-name="about"]').click()`)
      await page.waitFor(
        () => page.evaluate<string>(`location.pathname`),
        (path) => path === "/about",
        "the app navigated",
      )
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a placement saved under hamur:devtools wins over the config after a reload, and a broken value is the default",
    target,
    async (page) => {
      await page.goto("/")
      await page.evaluate(`localStorage.setItem("hamur:devtools", JSON.stringify({ placement: "top-left" }))`)
      await page.goto("/")
      await page.waitFor(
        () => page.evaluate(`${TOOLBAR}?.shadowRoot.querySelector("[data-pill]").dataset.placement`),
        (placement) => placement === "top-left",
        "the saved placement",
      )
      await page.evaluate(`localStorage.setItem("hamur:devtools", "{")`)
      await page.goto("/")
      await page.waitFor(
        () => page.evaluate(`${TOOLBAR}?.shadowRoot.querySelector("[data-pill]").dataset.placement`),
        (placement) => placement === "bottom-center",
        "the default placement",
      )
      await page.evaluate(`localStorage.removeItem("hamur:devtools")`)
    },
  )
})
