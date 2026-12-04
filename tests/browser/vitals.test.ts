import { beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { browserDescribe, browserTest, LIBRARIES, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const PLUGIN = `import { definePlugin, reportWebVitals } from "hamur/app";

export default definePlugin((app) => {
  if (!new URLSearchParams(location.search).has("vitals")) return;
  const seen = ((window as { __vitals?: unknown[] }).__vitals = []);
  reportWebVitals(app, (metric) => void seen.push(metric));
});
`

const FILES: Record<string, string> = { "app/plugins/vitals.client.ts": PLUGIN }

/** Counts the `PerformanceObserver`s the app creates; the page's own LCP observer is made before the constructor is replaced. */
const SPY = `(() => {
  const Original = PerformanceObserver;
  window.__lcpSeen = false;
  new Original(() => (window.__lcpSeen = true)).observe({ type: "largest-contentful-paint", buffered: true });
  window.__observers = 0;
  window.PerformanceObserver = class extends Original {
    constructor(callback) {
      super(callback);
      window.__observers++;
    }
  };
})();`

interface Metric {
  name: string
  value: number
  delta: number
  id: string
  rating: string
  navigationType: string
}

const hide = (page: Page) =>
  page.evaluate(`(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  })()`)

const load = async (page: Page, path: string) => {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: SPY })
  await page.goto(path)
  await page.waitFor(
    () => page.evaluate<boolean>("window.__lcpSeen"),
    Boolean,
    "the browser's largest contentful paint",
  )
}

const vitals = (page: Page) => page.evaluate<Metric[]>("window.__vitals ?? []")

browserDescribe("reportWebVitals", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "vitals", async (root) => {
          for (const [path, content] of Object.entries(FILES)) {
            await mkdir(dirname(join(root, path)), { recursive: true })
            await writeFile(join(root, path), content)
          }
        })
      }, SERVER_TIMEOUT)
      const target = { label: `${library}-vitals`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest(
        "a plugin's listener gets FCP and TTFB at once and LCP and CLS once each after hidden",
        target,
        async (page) => {
          await load(page, "/?vitals=1")
          const early = (
            await page.waitFor(
              () => vitals(page),
              (metrics) => ["FCP", "TTFB"].every((name) => metrics.some((metric) => metric.name === name)),
              "FCP and TTFB from reportWebVitals",
            )
          ).map((metric) => metric.name)
          expect(early).not.toContain("LCP")
          expect(early).not.toContain("CLS")
          await hide(page)
          const reported = await page.waitFor(
            () => vitals(page),
            (metrics) => ["LCP", "CLS"].every((name) => metrics.some((metric) => metric.name === name)),
            "LCP and CLS from reportWebVitals",
          )
          await hide(page)
          const after = await vitals(page)
          expect(after).toHaveLength(reported.length)
          for (const name of ["LCP", "CLS"]) {
            const found = after.filter((metric) => metric.name === name)
            expect(found).toHaveLength(1)
            expect(found[0]!.delta).toBe(found[0]!.value)
            expect(["good", "needs-improvement", "poor"]).toContain(found[0]!.rating)
            expect(found[0]!.id).toBeString()
          }
          expect(await page.evaluate<number>("window.__observers")).toBeGreaterThan(0)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("an app that registers no listener creates no PerformanceObserver", target, async (page) => {
        await load(page, "/")
        await hide(page)
        expect(await page.evaluate<number>("window.__observers")).toBe(0)
        expect(await page.evaluate<unknown>("window.__vitals")).toBeUndefined()
      })
    })
  }
})
