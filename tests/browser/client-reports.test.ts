import { beforeAll, describe, expect } from "bun:test"
import { writeDoorFiles } from "../utils/app.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  previewChanged,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const PLUGIN = `import { definePlugin } from "hamur/server";

export default definePlugin((server) => {
  const store = globalThis as { __reports?: unknown[] };
  const reports: unknown[] = (store.__reports = []);
  server.hooks.hook("client:report", (report) => void reports.push(report));
});
`
const ROUTE = `export default () => (globalThis as { __reports?: unknown[] }).__reports ?? [];
`

interface Report {
  type: string
  name?: string
  message?: string
  source?: string
  path?: string
  route?: string
  rating?: string
  value?: number
}

/** The reports the server hook saw that `match` accepts; the sink is shared by the tests of one server. */
const received = async (page: Page, count: number, match: (report: Report) => boolean): Promise<Report[]> =>
  page.waitFor(
    async () => ((await (await fetch(new URL("/api/reports-sink", page.origin))).json()) as Report[]).filter(match),
    (reports) => reports.length >= count,
    `${count} client reports on the server`,
  )

/** Wraps `fetch` and `sendBeacon` so the test counts the requests to the reports endpoint. */
const spyOnSending = (page: Page) =>
  page.evaluate(`(() => {
    window.__sent = [];
    const beacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => (window.__sent.push(String(url)), beacon(url, data));
  })()`)

const addButton = (page: Page, label: string, body: string) =>
  page.evaluate(`(() => {
    const button = document.createElement("button");
    button.textContent = ${JSON.stringify(label)};
    button.onclick = () => { ${body} };
    document.body.append(button);
  })()`)

const hide = (page: Page) =>
  page.evaluate(`(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  })()`)

browserDescribe("client reports", () => {
  for (const library of LIBRARIES.filter((name) => name === "react" || name === "html")) {
    describe(`conformance-${library} · preview with server.clientReports`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "client-reports", async (root) => {
          await editFile(root, "hamur.config.ts", (source) =>
            source.replace("app: {", "server: { clientReports: true }, app: {"),
          )
          await writeDoorFiles(root, { "plugin reports-sink": PLUGIN, "GET /api/reports-sink": ROUTE })
        })
      }, SERVER_TIMEOUT)
      const target = {
        label: `${library}-client-reports`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a click handler that throws sends one beacon and the report reaches the server hook",
        target,
        async (page) => {
          await page.goto("/about")
          await spyOnSending(page)
          await addButton(page, "Throw now", `throw new Error("click kaboom")`)
          await page.click("Throw now")
          const reports = await received(page, 1, (report) => report.message === "click kaboom")
          expect(reports).toHaveLength(1)
          expect(reports[0]).toMatchObject({ type: "error", message: "click kaboom", source: "window", path: "/about" })
          expect(await page.evaluate<string[]>("window.__sent")).toEqual(["/_hamur/reports"])
        },
      )

      browserTest("after a click and a hide one beacon carries LCP, CLS, INP, FCP and TTFB", target, async (page) => {
        await page.goto("/")
        await spyOnSending(page)
        await addButton(page, "Slow click", `const end = performance.now() + 120; while (performance.now() < end) {}`)
        await page.click("Slow click")
        await Bun.sleep(500)
        await hide(page)
        const vitals = await received(page, 5, (report) => report.type === "vital" && report.path === "/")
        expect(vitals.map((report) => report.name).sort()).toEqual(["CLS", "FCP", "INP", "LCP", "TTFB"])
        for (const report of vitals) {
          expect(report.path).toBe("/")
          expect(["good", "needs-improvement", "poor"]).toContain(report.rating!)
          expect(report.value).toBeGreaterThanOrEqual(0)
        }
        expect(await page.evaluate<string[]>("window.__sent")).toEqual(["/_hamur/reports"])
        expect(page.problems()).toEqual([])
      })
    })
  }
})
