import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const SOCKET_ROUTE = `import { defineHandler, type StandardSchemaV1 } from "hamur/server";

const text: StandardSchemaV1<{ text: string }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => (typeof (value as { text?: unknown } | null)?.text === "string" ? { value: value as { text: string } } : { issues: [{ message: "text must be a string" }] }),
  },
};

export const echoSocket = defineHandler({
  route: "/ws/echo",
  websocket: {
    schema: { message: text, send: text },
    message: (peer, message) => peer.send({ text: \`echo \${message.text}\` }),
  },
});
`

const CONNECT = `if (typeof window !== "undefined") (window as unknown as { __socket: unknown }).__socket = () => connectWebSocket("/ws/echo");`

const PAGES: Record<string, [file: string, source: string]> = {
  react: [
    "socket.tsx",
    `import { Link } from "@hamur/adapter-react";\nimport { connectWebSocket } from "hamur/app";\n\n${CONNECT}\n\nexport default function SocketPage() {\n  return (\n    <main>\n      <h1>Socket</h1>\n      <Link to="/about">About</Link>\n    </main>\n  );\n}\n`,
  ],
  html: [
    "socket.ts",
    `import { Link } from "@hamur/adapter-html";\nimport { connectWebSocket } from "hamur/app";\n\n${CONNECT}\n\nexport default function SocketPage(): string {\n  return \`<main><h1>Socket</h1>\${Link({ to: "/about", children: "About" })}</main>\`;\n}\n`,
  ],
}

const RECORD = `(() => {
  window.__shows = [];
  addEventListener("pageshow", (event) => window.__shows.push(event.persisted));
})()`

const log = (page: Page) => page.evaluate<string[]>("window.__log")

async function leaveAndReturn(page: Page, external: string): Promise<void> {
  await page.session.send("Network.setCacheDisabled", { cacheDisabled: false })
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: RECORD })
  await page.goto("/socket")
  await page.waitForPage("Socket", "/socket")
  await page.click("About")
  await page.waitFor(
    () => page.path(),
    (path) => path === "/about",
    "the client navigation to /about",
  )
  await page.evaluate(`(window.__counter = 41, window.__shows = [], true)`)
  await page.session.send("Page.navigate", { url: external })
  await page.waitFor(
    () => page.evaluate<string>("location.href"),
    (href) => href === external,
    "the external page",
  )
}

async function restore(page: Page): Promise<void> {
  await page.back()
  await page.waitFor(
    () => page.path(),
    (path) => path === "/about",
    "back to /about",
  )
  await page.waitFor(
    () => page.evaluate<boolean[]>("window.__shows ?? []"),
    (shows) => shows.length > 0,
    "the pageshow of the restored page",
  )
}

async function expectRestored(page: Page): Promise<void> {
  expect(await page.evaluate<boolean[]>("window.__shows")).toEqual([true])
  expect(await page.evaluate("performance.getEntriesByType('navigation')[0].notRestoredReasons ?? null")).toBeNull()
  expect(await page.evaluate<number>("window.__counter")).toBe(41)
}

browserDescribe("back/forward cache", () => {
  const external = Bun.serve({
    port: 0,
    fetch: () =>
      new Response("<!doctype html><title>External</title><h1>External</h1>", {
        headers: { "content-type": "text/html" },
      }),
  })
  afterAll(() => void external.stop(true))

  for (const library of Object.keys(PAGES)) {
    describe(`conformance-${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "bfcache", async (root) => {
          const [file, source] = PAGES[library]!
          await Bun.write(join(root, "server/socket.ts"), SOCKET_ROUTE)
          await editFile(
            root,
            "server/index.ts",
            (index) => `${index.trimEnd()}\nexport { echoSocket } from "./socket.ts";\n`,
          )
          await Bun.write(join(root, "app/pages", file), source)
        })
      }, SERVER_TIMEOUT)
      const target = {
        label: `${library}-bfcache`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "back from an external page restores the page from the cache",
        target,
        async (page) => {
          await leaveAndReturn(page, external.url.href)
          await restore(page)
          await expectRestored(page)
        },
        120_000,
      )

      browserTest(
        "back restores a page with an open socket, and the socket echoes after the restore",
        target,
        async (page) => {
          await page.session.send("Network.setCacheDisabled", { cacheDisabled: false })
          await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: RECORD })
          await page.goto("/socket")
          await page.waitForPage("Socket", "/socket")
          await page.evaluate(`(() => {
            window.__log = [];
            window.__ws = window.__socket();
            window.__ws.on("open", () => window.__log.push("open"));
            window.__ws.on("message", (data) => window.__log.push(data.text));
          })()`)
          await page.waitFor(
            () => log(page),
            (lines) => lines.includes("open"),
            "the socket to open",
          )
          await page.click("About")
          await page.waitFor(
            () => page.path(),
            (path) => path === "/about",
            "the client navigation to /about",
          )
          await page.evaluate(`(window.__counter = 41, window.__shows = [], true)`)
          await page.session.send("Page.navigate", { url: external.url.href })
          await page.waitFor(
            () => page.evaluate<string>("location.href"),
            (href) => href === external.url.href,
            "the external page",
          )
          await restore(page)
          await expectRestored(page)
          await page.waitFor(
            () => log(page),
            (lines) => lines.filter((line) => line === "open").length === 2,
            "the socket to reopen",
          )
          await page.evaluate(`window.__ws.send({ text: "c" })`)
          await page.waitFor(
            () => log(page),
            (lines) => lines.includes("echo c"),
            "the echo after the restore",
          )
          expect(await page.evaluate<string>("window.__ws.status")).toBe("open")
        },
        120_000,
      )
    })
  }
})
