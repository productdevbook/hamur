import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  editFile,
  previewChanged,
  SERVER_TIMEOUT,
  type ConsoleEntry,
  type Page,
} from "./runner.ts"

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
    `import { connectWebSocket } from "hamur/app";\n\n${CONNECT}\n\nexport default function SocketPage() {\n  return (\n    <main>\n      <h1>Socket</h1>\n    </main>\n  );\n}\n`,
  ],
  html: [
    "socket.ts",
    `import { connectWebSocket } from "hamur/app";\n\n${CONNECT}\n\nexport default function SocketPage(): string {\n  return "<main><h1>Socket</h1></main>";\n}\n`,
  ],
}

/** Chrome logs each attempt made while the server is down. */
const refused = (entry: ConsoleEntry) => /WebSocket connection to|ERR_CONNECTION_REFUSED/.test(entry.text)

const log = (page: Page) => page.evaluate<string[]>("window.__log")

browserDescribe("connectWebSocket", () => {
  for (const library of Object.keys(PAGES)) {
    describe(`conformance-${library} · preview with a socket route`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "websocket", async (root) => {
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
        label: `${library}-websocket`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "the client echoes JSON, reconnects after the server restarted and echoes again",
        target,
        async (page) => {
          await page.goto("/socket")
          await page.waitForPage("Socket", "/socket")
          await page.waitFor(
            () => page.evaluate<string>("typeof window.__socket"),
            (type) => type === "function",
            "the page to define __socket",
          )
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
          await page.evaluate(`window.__ws.send({ text: "a" })`)
          await page.waitFor(
            () => log(page),
            (lines) => lines.includes("echo a"),
            "the echo of a",
          )
          await server!.restart()
          await page.waitFor(
            () => log(page),
            (lines) => lines.filter((line) => line === "open").length === 2,
            "the client to reconnect",
            45_000,
          )
          await page.evaluate(`window.__ws.send({ text: "b" })`)
          await page.waitFor(
            () => log(page),
            (lines) => lines.includes("echo b"),
            "the echo of b",
          )
          expect(await log(page)).toEqual(["open", "echo a", "open", "echo b"])
          expect(await page.evaluate<string>("window.__ws.status")).toBe("open")
          expect(page.problems(refused)).toEqual([])
        },
        120_000,
      )
    })
  }
})
