import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const LOADER = `${DOC}.querySelector('button[data-row][data-kind="loader"][data-label="timeline"]')`
const SERVER = `${DOC}.querySelector('button[data-row][data-kind="server"][data-depth="1"]')`

const HANDLER = `import { defineHandler } from "hamur/server";

export const getApiTimeline = defineHandler({
  route: "/api/timeline",
  method: "GET",
  handler() {
    return { ok: true };
  },
});

export const loadTimeline = defineHandler({
  method: "GET",
  handler() {
    return { ok: true };
  },
});
`

const READS_PAGE = `import { read, useData } from "@hamur/adapter-html";
import { loadTimeline } from "#server";

export const reads = { answer: read(loadTimeline) };

export default function TimelineReads(): string {
  const { answer } = useData(reads);
  return "<main><h1>Timeline reads: " + answer.ok + "</h1></main>";
}
`

const PAGE = `export default function Timeline(): string {
  return "<main><h1>Timeline</h1></main>";
}
`

const LOAD = `export const load = async ({ fetch }: { fetch: (url: string) => Promise<unknown> }) => ({ answer: await fetch("/api/timeline") });
`

const prepare = async (root: string) => {
  await Bun.write(join(root, "server/timeline.ts"), HANDLER)
  const door = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(
    join(root, "server/index.ts"),
    `${door}export { getApiTimeline, loadTimeline } from "./timeline.ts";\n`,
  )
  await Bun.write(join(root, "app/pages/timeline.ts"), PAGE)
  await Bun.write(join(root, "app/pages/timeline.load.ts"), LOAD)
  await Bun.write(join(root, "app/pages/timeline-reads.ts"), READS_PAGE)
}

const row = (kind: string, label: string) =>
  `[...${DOC}.querySelectorAll('button[data-row][data-kind="${kind}"]')].find((row) => row.dataset.label.endsWith("${label}"))`

/** The Timeline tab on the html playground: a client navigation shows its loader request with the server span under it. */
browserDescribe("devtools Timeline tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html", prepare)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: "html-devtools-timeline",
      origin: () => server.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "navigating to /timeline lists its loader row and, one level below it, the server span of the request the loader sent",
      target,
      async (page) => {
        await page.goto("/")
        await page.waitFor(
          () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
          (count) => count === 1,
          "the toolbar",
        )
        await page.evaluate(`void window.__hamur_devtools.router.navigate("/timeline")`)
        await page.waitFor(
          () =>
            page.evaluate<number>(
              `window.__hamur_devtools.marks().filter((mark) => mark.name === "hamur:loader:timeline").length`,
            ),
          (count) => count === 1,
          "the loader mark",
        )
        expect(
          await page.evaluate<string>(
            `window.__hamur_devtools.marks().find((mark) => mark.name === "hamur:loader:timeline").detail.devtools.track`,
          ),
        ).toBe("Hamur")

        await page.evaluate(SHORTCUT)
        await page.waitFor(
          () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
          (found) => found === 1,
          "the panel",
        )
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/timeline"`)
        await page.waitFor(
          () => page.evaluate<number>(`${LOADER} ? 1 : 0`),
          (found) => found === 1,
          "the loader row",
        )
        await page.waitFor(
          () => page.evaluate<string>(`${SERVER}?.dataset.label ?? ""`),
          (label) => label === "GET /api/timeline",
          "the server span row",
        )

        const order = await page.evaluate<string>(
          `[...${DOC}.querySelectorAll("[data-row]")].map((row) => row.dataset.kind + ":" + row.dataset.depth).join(",")`,
        )
        expect(order).toMatch(/loader:0,server:1/)
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )

    browserTest(
      "navigating to a page with reads lists the row of its read with the server spans of its handler below it",
      { ...target, label: "html-devtools-timeline-reads" },
      async (page) => {
        await page.goto("/")
        await page.waitFor(
          () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
          (count) => count === 1,
          "the toolbar",
        )
        await page.evaluate(`void window.__hamur_devtools.router.navigate("/timeline-reads")`)
        await page.waitFor(
          () =>
            page.evaluate<number>(
              `window.__hamur_devtools.marks().filter((mark) => mark.name === "hamur:read:answer").length`,
            ),
          (count) => count === 1,
          "the read mark",
        )
        await page.evaluate(SHORTCUT)
        await page.waitFor(
          () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
          (found) => found === 1,
          "the panel",
        )
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/timeline"`)
        await page.waitFor(
          () => page.evaluate<number>(`${row("read", "answer")} ? 1 : 0`),
          (found) => found === 1,
          "the read row",
        )
        await page.waitFor(
          () => page.evaluate<string>(`${row("server", "#loadTimeline")}?.dataset.depth ?? ""`),
          (depth) => depth === "2",
          "the span of the handler below that of its request",
        )
        const order = await page.evaluate<string>(
          `[...${DOC}.querySelectorAll("[data-row]")].map((row) => row.dataset.kind + ":" + row.dataset.depth).join(",")`,
        )
        expect(order).toMatch(/read:0,server:1,server:2/)
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})
