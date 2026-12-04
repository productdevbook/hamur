import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT, type Page } from "./runner.ts"

const PROBE = `import { useState } from "react";
import { useAsyncData, useApp } from "@hamur/adapter-react";
import { $fetch, clearAsyncData } from "hamur/app";

export default function Probe() {
  const [page, setPage] = useState(1);
  const app = useApp();
  const { data, status, refresh } = useAsyncData("probe-list", () => $fetch<{ page: string; n: number }>("/api/probe", { query: { page } }), { watch: [page] });
  return (
    <main>
      <h1>Probe</h1>
      <p>Page state: {page}</p>
      <p>Data: {data ? \`p\${data.page} #\${data.n}\` : "none"} {status}</p>
      <button onClick={() => setPage(page + 1)}>Next</button>
      <button onClick={() => void refresh()}>Refresh</button>
      <button onClick={() => clearAsyncData(app, "probe-list")}>Clear</button>
    </main>
  );
}
`

const COUNTERS = `import { defineHandler, getQuery } from "hamur/server";

let probes = 0;
let whos = 0;

export const getApiProbe = defineHandler({
  route: "/api/probe",
  method: "GET",
  raw: true,
  handler: (_input: void, { event }) => ({ page: String(getQuery(event).page ?? ""), n: ++probes }),
});

export const getApiWho = defineHandler({
  route: "/api/who",
  method: "GET",
  raw: true,
  handler: (_input: void, { event }) => ({ page: String(getQuery(event).page ?? ""), n: ++whos }),
});
`

const LAYOUT = `import type { ReactNode } from "react";
import { useFetch } from "@hamur/adapter-react";
export default function DefaultLayout({ children }: { children?: ReactNode }) {
  const { data } = useFetch<{ page: string; n: number }>("/api/who");
  return <div><header>User {data ? "#" + data.n : "none"}</header>{children}</div>;
}
`

const USER_PAGE = (name: string, other: string) => `import { Link, useFetch } from "@hamur/adapter-react";
export default function Page() {
  const { data } = useFetch<{ page: string; n: number }>("/api/who");
  return <main><h1>${name} {data ? "#" + data.n : "none"}</h1><Link to="/${other}">Go ${other}</Link></main>;
}
`

const requests = (page: Page, path: string) =>
  page.evaluate<number>(
    `performance.getEntriesByType("resource").filter((entry) => new URL(entry.name).pathname === ${JSON.stringify(path)}).length`,
  )

/** The latest handler runs, clear resets, and a layout sharing a page's key is not updated while the page renders. */
browserDescribe("react useAsyncData", () => {
  describe("apps/playground/react · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => {
      server = await devPlayground("react", async (root) => {
        await writeFile(join(root, "app/pages/probe.tsx"), PROBE)
        await writeFile(join(root, "server/counters.ts"), COUNTERS)
        const door = join(root, "server/index.ts")
        await writeFile(
          door,
          `${await readFile(door, "utf8")}export { getApiProbe, getApiWho } from "./counters.ts";\n`,
        )
        await writeFile(join(root, "app/layouts/default.tsx"), LAYOUT)
        await writeFile(join(root, "app/pages/u1.tsx"), USER_PAGE("u1", "u2"))
        await writeFile(join(root, "app/pages/u2.tsx"), USER_PAGE("u2", "u1"))
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "react-playground", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "/probe: Next and Refresh fetch page 2; Clear then Refresh shows the new answer with one request",
      target,
      async (page) => {
        await page.goto("/probe")
        await page.waitForText("Data: p1 #1 success")
        await page.click("Next")
        await page.waitForText("Data: p2 #2 success")
        await page.click("Refresh")
        await page.waitForText("Data: p2 #3 success")
        await page.click("Clear")
        await page.waitForText("Data: none idle")
        const before = await requests(page, "/api/probe")
        await page.click("Refresh")
        await page.waitForText("Data: p2 #4 success")
        await Bun.sleep(300)
        expect(await requests(page, "/api/probe")).toBe(before + 1)
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(
      "a layout and pages sharing useFetch(/api/who): /u1 → /u2 → /u1 logs no update during another render",
      target,
      async (page) => {
        await page.goto("/u1")
        await page.waitFor(
          () => page.heading(),
          (heading) => heading.startsWith("u1 #"),
          "the page u1",
        )
        await page.click("Go u2")
        await page.waitFor(
          () => page.heading(),
          (heading) => heading.startsWith("u2 #"),
          "the page u2",
        )
        await page.click("Go u1")
        await page.waitFor(
          () => page.heading(),
          (heading) => heading.startsWith("u1 #"),
          "the page u1 again",
        )
        await Bun.sleep(300)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  })
})
