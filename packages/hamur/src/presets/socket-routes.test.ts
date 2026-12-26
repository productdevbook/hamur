import { expect, test } from "bun:test"
import { addBuildLogSink, type LogRecord } from "../log/index.ts"
import { logUnreadSockets, socketFraming, socketKeys } from "./socket-routes.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const define = (websocket: string, name = "chat") =>
  `import { defineHandler } from "hamur/server";\nexport const ${name} = defineHandler({ route: "/ws", websocket: ${websocket} });\n`

test("socketKeys reads the top-level keys of the websocket literal with their values as written", () => {
  const keys = socketKeys(
    define(
      `{ "ping": 20, idleTimeout: 60, maxBackpressure: 1024 * 1024, compress: true, async message(peer, m) { peer.send({ ping: 1 }); }, close: () => {} }`,
    ),
    "chat",
    false,
  )
  expect([...keys!]).toEqual([
    ["ping", "20"],
    ["idleTimeout", "60"],
    ["maxBackpressure", "1024 * 1024"],
    ["compress", "true"],
    ["message", ""],
    ["close", "() => {}"],
  ])
})

test("socketKeys reads past the comments beside the options and the hooks", () => {
  const keys = socketKeys(
    define(
      `/* the hooks */ {\n // of every message\n schema: { message: text }, // seconds\n ping: /* often */ 20, // last\n close() {} }`,
    ),
    "chat",
    false,
  )
  expect([...keys!]).toEqual([
    ["schema", "{ message: text }"],
    ["ping", "20"],
    ["close", ""],
  ])
})

test("socketKeys reads nothing when websocket is not a literal or the definition is not found", () => {
  expect(socketKeys(define("hooks"), "chat", false)).toBeUndefined()
  expect(socketKeys(define("{ ...hooks } as Hooks"), "chat", false)).toBeUndefined()
  expect(socketKeys(define("{ ping: 1 }"), "other", false)).toBeUndefined()
  expect(
    socketKeys(`export default defineHandler({ route: "/ws", websocket: { ping: 1 } });`, "default", false)?.get(
      "ping",
    ),
  ).toBe("1")
})

test("socketFraming is json for a written schema, raw without one or with schema: undefined, unset when the build cannot read websocket", () => {
  const framing = (websocket: string, source = define(websocket)) => socketFraming(socketKeys(source, "chat", false))
  expect(framing("{ schema: { message: text }, message() {} }")).toBe("json")
  expect(framing("{ schema, message() {} }")).toBe("json")
  expect(framing("{ message() {} }")).toBe("raw")
  expect(framing("{ schema: undefined, message() {} }")).toBe("raw")
  expect(framing("hooks")).toBeUndefined()
  expect(framing("{ ...base, schema }")).toBeUndefined()
  expect(
    framing("", `import { defineHandler } from "hamur/server";\nexport const chat = defineHandler(opts);\n`),
  ).toBeUndefined()
})

test("logUnreadSockets logs one line per socket route the build cannot read", () => {
  const records: LogRecord[] = []
  const remove = addBuildLogSink({ write: (record) => void records.push(record) })
  try {
    logUnreadSockets([
      { path: "/ws", label: "server/chat.ts#chat" },
      { path: "/ws/read", label: "server/chat.ts#read", keys: new Map([["schema", "{}"]]) },
    ])
  } finally {
    remove()
  }
  expect(records.map((record) => [record.level, record.msg])).toEqual([
    [
      "warn",
      diagnostic(
        "HAMUR_W2051",
        "websocket of /ws (server/chat.ts#chat) is not an object literal the build can read; connectWebSocket treats it as raw frames: write schema in the literal",
      ),
    ],
  ])
})
