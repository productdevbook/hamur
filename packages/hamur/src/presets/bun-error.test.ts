import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createLogger, type LogRecord } from "../log/logger.ts"
import { setServerLogger, useLogger } from "../server/event.ts"
import { createAppHandler } from "../runtime/handler.ts"
import type { SocketBinding } from "../server/websocket.ts"
import { bunServe } from "./bun-sockets.ts"
import serve, { unpublishServer, type AppHandler } from "./bun.ts"

const records: LogRecord[] = []
const previous = useLogger()

const thrower: AppHandler = {
  async fetch(request) {
    if (new URL(request.url).pathname === "/ok") return new Response("fine")
    throw new RangeError("secret allocation failure")
  },
}

let server: Bun.Server<unknown>

beforeAll(() => {
  setServerLogger(createLogger({ sink: { write: (record) => records.push(record) } }))
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    development: false,
    ...bunServe(thrower, { maxPayloadLength: 1024 }),
  })
})

afterAll(() => {
  void server.stop(true)
  setServerLogger(previous)
})

describe("a throw that reaches Bun.serve", () => {
  test("answers a client that prefers HTML with Hamur's 500 page and logs the error with its request", async () => {
    records.length = 0
    const response = await fetch(`${server.url}boom?x=1`, { headers: { accept: "text/html" } })
    const body = await response.text()
    expect(response.status).toBe(500)
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
    expect(body).toContain("<h1>500</h1>")
    expect(body).toContain("Internal Server Error")
    expect(body).not.toContain("secret allocation failure")
    expect(body).not.toContain("Something went wrong!")
    expect(records).toHaveLength(1)
    expect(records[0]).toMatchObject({
      level: "error",
      bindings: { name: "hamur" },
      fields: { phase: "request", status: 500, method: "GET", path: "/boom" },
    })
    expect(records[0]!.err).toBeInstanceOf(RangeError)
  })

  test("answers any other client with the JSON error and no message or stack of the throw", async () => {
    records.length = 0
    const response = await fetch(`${server.url}boom`)
    expect(response.status).toBe(500)
    expect(response.headers.get("content-type")).toContain("application/json")
    expect(await response.json()).toEqual({ status: 500, message: "Internal Server Error" })
    expect(records).toHaveLength(1)
  })

  test("a throw in the tick of the request, and one of a step on the finished answer, are answered with their request", async () => {
    const { answer } = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      server: { logLevel: "silent" },
      platformSteps: {
        finish: [
          {
            name: "broken",
            segment: "finish",
            run() {
              throw new RangeError("secret allocation failure")
            },
          },
        ],
      },
    })
    const sync = () => {
      throw new RangeError("secret allocation failure")
    }
    setServerLogger(createLogger({ sink: { write: (record) => records.push(record) } }))
    const stub = { requestIP: () => null, publish: () => 0 } as unknown as Bun.Server<SocketBinding>
    for (const fetch of [sync, answer]) {
      records.length = 0
      const response = await bunServe({ fetch }, { maxPayloadLength: 1024 }).fetch(
        new Request("http://localhost/late", { headers: { accept: "text/html" } }),
        stub,
      )
      expect(response!.status).toBe(500)
      expect(await response!.text()).toContain("<h1>500</h1>")
      expect(records.at(-1)).toMatchObject({ fields: { phase: "request", status: 500, method: "GET", path: "/late" } })
    }
    unpublishServer(stub)
  })

  test("a caller that is no server, such as the prerender, gets the throw itself as a rejection, and always a promise", async () => {
    records.length = 0
    const failure = new RangeError("the cause")
    const make = (answer: () => Response) =>
      serve({ fetch: async () => answer(), answer }, { maxBodySize: 1024 }) as {
        fetch(request: Request): Promise<Response>
      }
    const broken = make(() => {
      throw failure
    }).fetch(new Request("http://localhost/x"))
    expect(await broken.catch((error: unknown) => error)).toBe(failure)
    expect(records).toHaveLength(0)
    expect(make(() => new Response("ready")).fetch(new Request("http://localhost/x"))).toBeInstanceOf(Promise)
  })

  test("leaves a handled request alone", async () => {
    records.length = 0
    const response = await fetch(`${server.url}ok`)
    expect(await response.text()).toBe("fine")
    expect(records).toHaveLength(0)
  })
})
