import { beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, type Page } from "./runner.ts"

const QWIK_CORE_MARK = "q:container"
const OWN_TEXT = ["Home page", "About page", "Layout count", "Count: "]

let server: Awaited<ReturnType<typeof previewFixture>> | undefined
const target = { label: "qwik-resume", origin: () => server!.origin, output: () => server?.output() ?? "" }
let routing: Awaited<ReturnType<typeof previewFixture>> | undefined
const routingTarget = {
  label: "qwik-resume-prefetch",
  origin: () => routing!.origin,
  output: () => routing?.output() ?? "",
}

const pathOf = (url: string) => new URL(url).pathname
const sameOrigin = (page: Page) => page.requests.filter((url) => url.startsWith(page.origin))
const chunksOf = (urls: string[]) => urls.map(pathOf).filter((path) => path.endsWith(".js"))

/** The chunk files the `q-e:` and `q-d:` attributes of the page name, `<chunk>#<symbol>#<captured>#<other chunks>`. */
const namedChunks = (page: Page, selector?: string): Promise<string[]> =>
  page.evaluate<string[]>(`(() => {
    const elements = ${selector ? `[document.querySelector(${JSON.stringify(selector)})]` : `[...document.querySelectorAll("*")]`};
    const values = elements.flatMap((element) => [...element.attributes].filter((a) => /^q-[ewd]:/.test(a.name)).map((a) => a.value));
    return [...new Set(values.flatMap((value) => value.split("#").filter((part) => part.endsWith(".js"))))];
  })()`)

const chunkText = async (path: string) => (await fetch(new URL(path, server!.origin))).text()

/** The paths of the files the page asked for before its `load` event, from Resource Timing. */
const beforeLoad = (page: Page) =>
  page.evaluate<string[]>(`(() => {
    const load = performance.getEntriesByType("navigation")[0].loadEventStart;
    return performance.getEntriesByType("resource").filter((entry) => entry.startTime < load).map((entry) => new URL(entry.name).pathname);
  })()`)

/** Waits until every `modulepreload` the start trigger added once the page was idle has been requested; returns their URLs. */
const idlePreloads = (page: Page) =>
  page.waitFor(
    async () => {
      const hrefs = await page.evaluate<string[]>(
        `[...document.querySelectorAll('link[rel="modulepreload"]')].map((link) => link.href)`,
      )
      return hrefs.every((href) => page.requests.includes(href)) ? hrefs : []
    },
    (hrefs) => hrefs.length > 0,
    "the idle preloads",
  )

/** The import map's URLs, made absolute. */
const importMapOf = (page: Page) =>
  page.evaluate<Record<string, string>>(`(() => {
    const imports = JSON.parse(document.querySelector('script[type="importmap"]').textContent).imports;
    return Object.fromEntries(Object.entries(imports).map(([key, url]) => [key, new URL(url, location.href).href]));
  })()`)

/** The URLs of the files `url` imports statically, and of theirs, read from the served text: `import"x"`, `from"x"`. */
async function staticClosure(url: string, imports: Record<string, string>): Promise<string[]> {
  const out: string[] = []
  const visit = async (from: string) => {
    const text = await (await fetch(from)).text()
    for (const [, specifier] of text.matchAll(/(?:^|[^\w$.])(?:import|from)\s*["']([^"']+)["']/g)) {
      const to =
        imports[specifier!] ??
        (/^\.{0,2}\//.test(specifier!) && specifier!.endsWith(".js") ? new URL(specifier!, from).href : undefined)
      if (to === undefined || to === url || out.includes(to)) continue
      out.push(to)
      await visit(to)
    }
  }
  await visit(url)
  return out
}

/**
 * The URLs the start trigger preloads for the levels of the page on screen: the chunks the names of its `data-hamur-render` reach
 * through static and render imports, the entry's slot first, the entry itself left out.
 */
const renderPreloadOf = (page: Page) =>
  page.evaluate<string[]>(`(async () => {
    const names = JSON.parse(document.querySelector("script[data-hamur-render]")?.getAttribute("data-hamur-render") ?? "[]");
    const map = JSON.parse(document.querySelector('script[type="importmap"]').textContent).imports;
    const graph = await (await fetch(map["#hamur-chunk/graph"])).json();
    const seen = new Set();
    const visit = (at) => {
      if (seen.has(at)) return;
      seen.add(at);
      for (const to of [...graph.imports[at], ...(graph.render?.[String(at)] ?? [])]) visit(to);
    };
    if (graph.keys.at(-1) === "entry") visit(graph.keys.length - 1);
    for (const name of names) if (graph.routes?.[name] !== undefined) visit(graph.routes[name]);
    const base = new URL(map["#hamur-chunk/graph"], location.href);
    return [...seen].filter((at) => graph.keys[at] !== "entry").map((at) => new URL(graph.files[at] + ".js" + base.search, base).href);
  })()`)

/** Waits until every URL of `urls` has been requested. */
const requested = (page: Page, urls: string[], what: string) =>
  page.waitFor(
    async () => urls.filter((url) => !page.requests.includes(url)),
    (missing) => missing.length === 0,
    what,
  )

/** Whether nothing the idle preload fetched has run: the entry defines `__hamur_preload` and `__hamur_render`, and the client sets `hamurKey`. */
const nothingRan = (page: Page) =>
  page.evaluate<boolean>(
    "globalThis.__hamur_preload === undefined && globalThis.__hamur_render === undefined && !history.state?.hamurKey",
  )

async function hover(page: Page, selector: string): Promise<void> {
  const { x, y } = await page.evaluate<{ x: number; y: number }>(`(() => {
    const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`)
  await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y })
}

const started = (page: Page) =>
  page.waitFor(() => page.evaluate<boolean>("Boolean(history.state?.hamurKey)"), Boolean, "the client to start")

browserDescribe("qwik · resume", () => {
  beforeAll(async () => {
    server = await previewFixture("qwik-render", "qwik-resume")
  }, 180_000)

  browserTest(
    "/ before load downloads the document alone; once idle the client runtime, with no Qwik, and the render closure of the page's levels are fetched and none runs; a hover on a link starts the client",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home page", "Count: 0", "Layout count: 0"])
      expect((await beforeLoad(page)).filter((path) => !path.endsWith(".css") && path !== "/favicon.ico")).toEqual([])

      const closure = await renderPreloadOf(page)
      expect(closure.length).toBeGreaterThan(0)
      await requested(page, closure, "the render closure of the page's levels")
      expect(await nothingRan(page)).toBe(true)
      const segments = new Set((await namedChunks(page)).map((chunk) => chunk.replace(/^.*\//, "")))
      const runtime = chunksOf(sameOrigin(page)).filter((path) => !closure.some((url) => pathOf(url) === path))
      expect(runtime.length).toBeGreaterThan(0)
      for (const path of runtime) {
        expect(segments.has(path.replace(/^.*\//, "")), `${path} is a segment chunk`).toBe(false)
        const text = await chunkText(path)
        expect(text.includes(QWIK_CORE_MARK), `${path} holds @qwik.dev/core`).toBe(false)
        for (const own of OWN_TEXT) expect(text.includes(own), `${path} holds "${own}"`).toBe(false)
      }

      await hover(page, 'a[href="/about"]')
      await started(page)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "after the idle preload the counter's first click requests only chunks its q-e:click names",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Count: 0"])
      const named = (await namedChunks(page, "#count")).map((chunk) => pathOf(new URL(chunk, page.origin).href))
      expect(named.length).toBeGreaterThan(0)
      await idlePreloads(page)
      await requested(page, await renderPreloadOf(page), "the render closure of the page's levels")
      const before = page.requests.length
      await page.click("Count: 0")
      await page.waitForLines(["Count: 1"])
      const added = [...new Set(chunksOf(page.requests.slice(before)))]
      const namedFiles = new Set(named.map((path) => path.replace(/^.*\//, "")))
      const others = added.filter((path) => !namedFiles.has(path.replace(/^.*\//, "")))
      expect(others, others.join(", ")).toEqual([])
      await page.click("Count: 1")
      await page.waitForLines(["Count: 2"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a link clicked before any hover navigates with no document request", target, async (page) => {
    await page.gotoScriptFree("/")
    await page.waitForLines(["Home page"])
    await page.evaluate(`document.querySelector('a[href="/about"]').click()`)
    await page.waitForLines(["About page"], ["Home page"])
    expect(await page.path()).toBe("/about")
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a link navigation updates the page with no document request and keeps the layout's state",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.click("Layout count: 0")
      await page.waitForLines(["Layout count: 1"])
      await page.click("Layout count: 1")
      await page.waitForLines(["Layout count: 2"])
      await page.evaluate(`document.querySelector("#layout-count").__kept = true`)
      await page.click("About")
      await page.waitForLines(["About page", "Layout count: 2"], ["Home page"])
      await page.click("Home")
      await page.waitForLines(["Home page", "Layout count: 2", "Count: 0"], ["About page"])
      expect(await page.evaluate<boolean>(`document.querySelector("#layout-count").__kept === true`)).toBe(true)
      await page.click("Count: 0")
      await page.waitForLines(["Count: 1"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a page rendered in the browser mounts, counts and navigates with update", target, async (page) => {
    await page.goto("/client")
    await page.waitForLines(["Client page", "Count: 0", "Layout count: 0"])
    await page.click("Count: 0")
    await page.waitForLines(["Count: 1"])
    await page.click("Layout count: 0")
    await page.waitForLines(["Layout count: 1"])
    await page.click("About")
    await page.waitForLines(["About page", "Layout count: 1"], ["Client page"])
    expect(page.documents.length).toBe(1)
    expect(page.problems()).toEqual([])
  })
})

browserDescribe("qwik · runtime prefetch", () => {
  beforeAll(async () => {
    routing = await previewFixture("qwik-routing", "qwik-resume-prefetch")
  }, 180_000)

  browserTest(
    "no script is requested before load; once idle and 500 ms after the page's last file the entry, its static imports, the app modules chunk with the client plugins, the chunk graph and the render closure of the page's levels are requested and none runs; the first click requests none of them again",
    routingTarget,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home page"])
      expect((await beforeLoad(page)).filter((path) => path.endsWith(".js"))).toEqual([])
      const imports = await importMapOf(page)
      const entry = imports["#hamur-chunk/entry"]!
      const graph = imports["#hamur-chunk/graph"]!
      const closure = await staticClosure(entry, imports)
      expect(closure.length).toBeGreaterThan(0)
      const render = await renderPreloadOf(page)
      expect(render.length).toBeGreaterThan(0)
      const manifest = (await Bun.file(join(routing!.root, ".output/server/manifest.json")).json()) as {
        app?: { js: string[] }
        plugins?: { js: string[] }
      }
      const appModules = [...(manifest.app?.js ?? []), ...(manifest.plugins?.js ?? [])].map(
        (path) => new URL(path, routing!.origin).href,
      )
      expect(appModules.length).toBeGreaterThan(0)
      const files = [...new Set([entry, ...closure, ...appModules, graph, ...render])]
      await requested(page, files, "the idle preloads")
      const linked = await page.evaluate<string[]>(
        `[...document.querySelectorAll('link[rel="modulepreload"]')].map((link) => link.href)`,
      )
      expect(linked.toSorted()).toEqual(files.filter((url) => url !== graph).toSorted())
      expect(
        await page.evaluate<Array<{ href: string; crossorigin: string | null }>>(
          `[...document.querySelectorAll('link[rel="preload"][as="fetch"]')].map((link) => ({ href: link.href, crossorigin: link.getAttribute("crossorigin") }))`,
        ),
      ).toEqual([{ href: graph, crossorigin: "anonymous" }])
      const unsettled = await page.evaluate<string[]>(`(() => {
        const preloaded = new Set(${JSON.stringify(files)});
        // The browser asks for the icon by itself, whenever it likes.
        const entries = performance.getEntriesByType("resource").filter((entry) => !entry.name.endsWith("/favicon.ico"));
        const first = Math.min(...entries.filter((entry) => preloaded.has(entry.name)).map((entry) => entry.startTime));
        return entries.filter((entry) => !preloaded.has(entry.name) && entry.responseEnd <= first && entry.responseEnd > first - 500).map((entry) => entry.name);
      })()`)
      expect(unsettled).toEqual([])
      expect(await nothingRan(page)).toBe(true)
      const before = page.requests.length
      await page.click("About")
      await page.waitForLines(["About page"], ["Home page"])
      expect(page.requests.slice(before).filter((url) => files.includes(url))).toEqual([])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "with Save-Data on nothing is requested at idle, and the first click still navigates",
    routingTarget,
    async (page) => {
      await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
        source: `Object.defineProperty(Navigator.prototype, "connection", { configurable: true, get: () => ({ saveData: true, effectiveType: "4g" }) });`,
      })
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home page"])
      await Bun.sleep(1500)
      expect(chunksOf(sameOrigin(page))).toEqual([])
      expect(await page.evaluate<number>(`document.querySelectorAll('link[rel="modulepreload"]').length`)).toBe(0)
      await page.click("About")
      await page.waitForLines(["About page"], ["Home page"])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
