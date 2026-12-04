import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devFixture, SERVER_TIMEOUT } from "./runner.ts"

const PLUGIN = `import { definePlugin } from "hamur/app";

export default definePlugin((app) => {
  console.warn("c874 browser warning");
  app.hooks.hook("app:ssrLogs", (records) => {
    (window as any).__ssrLogs = records.map((record) => record.msg);
  });
});
`

const HANDLER = `import { defineHandler } from "hamur/server";

export const loadConsole = defineHandler({
  method: "GET",
  handler(_input: void, { event }) {
    event.log.info("c874 loader says hi");
    return { ok: true };
  },
});
`

/** Console forwarding to the terminal and the [ssr] group. */
browserDescribe("log forwarding", () => {
  let server: Awaited<ReturnType<typeof devFixture>>
  beforeAll(
    async () =>
      void (server = await devFixture("dev-server", "c874", async (root) => {
        await Bun.write(join(root, "server/pages/console.ts"), HANDLER)
        await Bun.write(
          join(root, "server/index.ts"),
          `${await Bun.file(join(root, "server/index.ts")).text()}export { loadConsole } from "./pages/console.ts";\n`,
        )
        await Bun.write(
          join(root, "app/pages/console.load.ts"),
          `import { loadConsole } from "#server";\n\nexport const load = () => loadConsole();\n`,
        )
        await Bun.write(
          join(root, "app/pages/console.ts"),
          `export default (): string => "<main><h1>Console</h1></main>";\n`,
        )
        await Bun.write(join(root, "app/plugins/c874.client.ts"), PLUGIN)
      })),
    SERVER_TIMEOUT,
  )
  afterAll(() => server?.stop())
  const target = { label: "dev-console", origin: () => server.origin, output: () => server?.output() ?? "" }

  browserTest(
    "a console.warn of the page prints as [browser] with its source file, and /_hamur/logs lists it",
    target,
    async (page) => {
      await page.goto("/console")
      await page.waitFor(
        async () => server.output(),
        (text) => /\[browser\] warn c874 browser warning \(app\/plugins\/c874\.client\.ts:\d+\)/.test(text),
        "the forwarded warning",
      )
      const logs = await (await fetch(`${server.origin}/_hamur/logs?once=1`)).text()
      expect(logs).toMatch(/"msg":"warn c874 browser warning \(app\/plugins\/c874\.client\.ts:\d+\)"/)
      expect(server.output().match(/\[browser\] warn c874 browser warning/g)).toHaveLength(1)
    },
  )

  browserTest(
    "the browser console gets one [ssr] group with the loader's log line, and app:ssrLogs gets the records first",
    target,
    async (page) => {
      await page.goto("/console")
      await page.waitFor(
        async () => page.console.map((entry) => `${entry.level} ${entry.text}`),
        (lines) => lines.some((line) => /^startGroupCollapsed \[ssr\] \d+ log lines? for \/console$/.test(line)),
        "the [ssr] group",
      )
      expect(
        page.console.filter((entry) => entry.level === "startGroupCollapsed" && entry.text.startsWith("[ssr]")),
      ).toHaveLength(1)
      expect(page.console.some((entry) => entry.level === "info" && entry.text.includes("c874 loader says hi"))).toBe(
        true,
      )
      const seen = await page.evaluate<string[]>("window.__ssrLogs")
      expect(seen.some((line) => line.includes("c874 loader says hi"))).toBe(true)
      expect(server.output()).not.toContain("[browser] info")
    },
  )
})
