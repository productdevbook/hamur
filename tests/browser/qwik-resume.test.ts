import { beforeAll, expect } from "bun:test"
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
    "/ before load downloads the document alone; the client entry, preloaded once idle and run on a hover on a link, adds no Qwik",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Home page", "Count: 0", "Layout count: 0"])
      expect((await beforeLoad(page)).filter((path) => !path.endsWith(".css") && path !== "/favicon.ico")).toEqual([])

      const segments = new Set((await namedChunks(page)).map((chunk) => chunk.replace(/^.*\//, "")))
      await hover(page, 'a[href="/about"]')
      await started(page)
      const added = chunksOf(sameOrigin(page))
      expect(added.length).toBeGreaterThan(0)
      for (const path of added) {
        expect(segments.has(path.replace(/^.*\//, "")), `${path} is a segment chunk`).toBe(false)
        const text = await chunkText(path)
        expect(text.includes(QWIK_CORE_MARK), `${path} holds @qwik.dev/core`).toBe(false)
        for (const own of OWN_TEXT) expect(text.includes(own), `${path} holds "${own}"`).toBe(false)
      }
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "the counter's first click loads only the chunks its q-e:click names and the core chunk",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitForLines(["Count: 0"])
      const named = (await namedChunks(page, "#count")).map((chunk) => pathOf(new URL(chunk, page.origin).href))
      expect(named.length).toBeGreaterThan(0)
      await idlePreloads(page)
      const before = page.requests.length
      await page.click("Count: 0")
      await page.waitForLines(["Count: 1"])
      const added = [...new Set(chunksOf(page.requests.slice(before)))]
      const namedFiles = new Set(named.map((path) => path.replace(/^.*\//, "")))
      const others = added.filter((path) => !namedFiles.has(path.replace(/^.*\//, "")))
      for (const path of named) expect(added.map((p) => p.replace(/^.*\//, ""))).toContain(path.replace(/^.*\//, ""))
      expect(others.length, others.join(", ")).toBe(1)
      expect((await chunkText(others[0]!)).includes(QWIK_CORE_MARK), `${others[0]} is the core chunk`).toBe(true)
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
    "no script is requested before load; once idle the entry, its static imports and the chunk graph are requested and none runs; the first click requests none of them again",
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
      const files = [entry, ...closure, graph]
      const preloaded = await idlePreloads(page)
      expect(preloaded.toSorted()).toEqual([...new Set(files)].toSorted())
      expect(await page.evaluate<boolean>("globalThis.__hamur_preload === undefined")).toBe(true)
      expect(await page.evaluate<boolean>("Boolean(history.state?.hamurKey)")).toBe(false)
      const before = page.requests.length
      await page.click("About")
      await page.waitForLines(["About page"], ["Home page"])
      expect(page.requests.slice(before).filter((url) => files.includes(url))).toEqual([])
      expect(page.documents.length).toBe(1)
      expect(page.problems()).toEqual([])
    },
  )
})
