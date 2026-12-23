import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { rename } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { buildFixture, createApp, linkPackages, type Fixture, type FakeApp } from "./utils/app.ts"
import { expectStreamedShell, readShell, storedShells } from "./utils/shells.ts"
import { DiagnosticError } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { HAMUR_E2155 } from "../packages/hamur/src/shared/diagnostics/server/HAMUR_E2155.ts"
import { SYNCED_APP, SYNCED_CONFIG, syncedCases, syncedClient, syncedFullCase } from "./utils/synced-state.ts"
import { findWorkerd, serveWorkerd } from "./utils/workerd.ts"
import { MARKDOWN_APP, MARKDOWN_HTML } from "./utils/markdown.ts"
import {
  BYPASS_APP,
  expectBypassed,
  NOT_FOUND_DOCS,
  NOT_FOUND_FILES,
  NOT_FOUND_TEXTS,
  notFoundDocsConfig,
  serverCode,
} from "./utils/file-only.ts"
import { PUSH_ROUTES, pushRequest, readSent, RFC as PUSH_RFC, type SentPush } from "../packages/pwa/test/push.ts"
import { createDevCertificate } from "../packages/hamur/src/dev/cert.ts"
import {
  CLOUDFLARE_MAIL_APP,
  cloudflareMailConfig,
  SMTP_APP,
  SMTP_ENV,
  SMTP_DKIM_RECORDS,
  smtpConfig,
} from "../packages/mail/test/smtp-app.ts"
import { verifyDkim } from "../packages/mail/test/dkim.ts"
import { adasStream, broadcastApp, broadcastConfig } from "../packages/notifications/test/broadcast-app.ts"
import { startSmtpServer } from "../packages/mail/test/smtp-server.ts"
import { generateVapidKeys } from "../packages/pwa/src/server/index.ts"
import { COMPOSED_APP, DELEGATING_APP, pipelineConfig, ROUTE_RULES_WARNING } from "./utils/pipeline.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostic-link.ts"
import { parse, stringify } from "../packages/hamur/src/shared/serialize.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const FIXTURES = join(import.meta.dir, "fixtures")
const pageNames = (library: string) =>
  readdirSync(join(FIXTURES, `conformance-${library}`, "app/pages")).map((file) => file.split(".")[0])
const rootContent = (html: string) => html.match(/<div id="__hamur">([\s\S]*?)<\/div><script/)?.[1] ?? ""
const visible = (html: string) => rootContent(html).replace(/<!--[\s\S]*?-->/g, "")
const payload = (html: string) =>
  JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!)

const SOCKET_APP = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/live.ts": `import { docEvents, roomPresence } from "#server";\nexport default () => String(typeof docEvents) + String(typeof roomPresence);\n`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nimport { who } from "./who.ts";\nexport { chat } from "./chat.ts";\nexport { announce, rooms, topics } from "./topics.ts";\nexport { docEvents, roomPresence, sayDoc } from "./live.ts";\nexport { peers, proto } from "./upgrade.ts";\nexport { boom, rpc, rpcHttp } from "./rpc.ts";\nimport { watch } from "./rpc.ts";\nexport default defineServer({ handlerMiddleware: [who], plugins: [watch] });\n`,
  "server/who.ts": `import { createError, defineMiddleware } from "hamur/server";\nexport const who = defineMiddleware(({ event }) => {\n  if (event.url.searchParams.has("deny")) throw createError({ status: 401 });\n  event.context.who = "ada";\n});\n`,
  "server/chat.ts": `import { defineHandler } from "hamur/server";
export const chat = defineHandler({
  route: "/_ws/:room",
  websocket: {
    open(peer) { peer.send(\`hi \${peer.params.room} \${peer.context.who}\`); },
    message(peer, message) {
      if (message === "bye") return peer.close(4000, "bye");
      if (message === "boom") throw new Error("boom");
      peer.send(\`echo \${message}\`);
    },
    error(peer, error) { peer.send(\`error \${error.message}\`); },
  },
});\n`,
  "server/topics.ts": `import { defineHandler, publish } from "hamur/server";
export const topics = defineHandler({
  route: "/_topics/:who",
  websocket: {
    message(peer, message) {
      if (message === "join") return (peer.subscribe("room"), peer.send("joined"));
      if (message === "ping") return peer.send("pong");
      if (typeof message === "string" && message.startsWith("say ")) peer.publish("room", \`\${peer.params.who}: \${message.slice(4)}\`);
    },
    error(peer, error) { peer.send(\`error \${error.message}\`); },
  },
});
export const rooms = defineHandler({
  route: "/_rooms/:who",
  websocket: {
    open(peer) { peer.send(\`open \${peer.id}\`); },
    message(peer, message) {
      if (message === "join") return (peer.subscribe("room"), peer.send("joined"));
      if (message === "state") {
        const url = new URL(peer.request.url);
        return peer.send(JSON.stringify({ id: peer.id, who: peer.params.who, topics: [...peer.topics], context: peer.context.who, url: url.pathname + url.search, headers: [...peer.request.headers.keys()].length, peers: peer.peers.size }));
      }
      if (typeof message === "string" && message.startsWith("fill")) {
        const head = message.slice(5) || "t";
        let topic = "";
        try {
          for (let i = 0; i < 20; i++) peer.subscribe((topic = \`\${head}\${i}\`.padEnd(250, "x")));
        } catch (error) {
          return peer.send(JSON.stringify({ error: String(error), added: peer.topics.has(topic) }));
        }
      }
      peer.send(\`echo \${message}\`);
    },
  },
});
export const announce = defineHandler({ route: "/_announce", method: "GET", raw: true, handler: async () => (await publish("room", { news: 1 }), Response.json({ sent: true })) });\n`,
  "server/live.ts": `import { defineHandler, presence, publish, subscribe } from "hamur/server";
export const roomPresence = defineHandler({
  live: true,
  async *handler(input, { signal }) {
    for await (const list of presence(input.topic, { id: input.id }, { signal })) yield list.map((member) => member.id);
  },
});
export const docEvents = defineHandler({
  live: true,
  async *handler(input, { signal }) {
    const messages = subscribe(input.topic, { signal });
    yield "ready";
    for await (const message of messages) yield message;
  },
});
export const sayDoc = defineHandler({ route: "/_say", method: "GET", raw: true, handler: async (_, { event }) => (await publish(event.url.searchParams.get("t"), { n: 1 }), Response.json({ sent: true })) });\n`,
  "server/rpc.ts": `import { createError, defineHandler, useEvent } from "hamur/server";
const seen = [];
let counted = 0;
export const watch = (server) => {
  server.hooks.hook("function:error", (_error, { name }) => void seen.push(name));
};
const add = defineHandler({ handler: ({ a, b }) => a + b });
const whoami = defineHandler({ handler: (_, { event }) => event.context.who });
const whereami = defineHandler({ handler: () => useEvent().url.pathname });
const count = defineHandler({ method: "GET", handler: () => ++counted });
const hooked = defineHandler({ handler: () => seen.splice(0) });
const taken = defineHandler({ handler: () => { throw createError({ status: 409, message: "Taken" }); } });
export const boom = defineHandler({ handler: () => { throw new Error("s3cret"); } });
export const rpc = defineHandler({ route: "/_rpc", websocket: { origin: "any" }, jsonRpc: { methods: { add, whoami, whereami, count, hooked, taken, boom } } });
export const rpcHttp = defineHandler({ route: "/_rpc/http", jsonRpc: { methods: { add } } });\n`,
  "server/upgrade.ts": `import { createError, defineHandler, setCookie } from "hamur/server";
export const proto = defineHandler({
  route: "/_proto/:id",
  websocket: {
    upgrade(event) {
      if (event.params.id === "deny") throw createError({ status: 401 });
      setCookie(event, "seen", "1");
      return { protocol: "graphql-transport-ws", headers: { "x-upgraded": "1" }, context: { via: "upgrade" } };
    },
    open(peer) { peer.send(\`\${peer.context.via} \${peer.readyState} \${peer.remoteAddress}\`); },
  },
});
export const peers = defineHandler({
  route: "/_peers/:id",
  websocket: {
    message(peer, message) {
      if (message === "count") return peer.send(String(peer.peers.size));
      peer.terminate();
    },
  },
});\n`,
}

function connect(url: string, headers: Record<string, string> = {}, protocols: string[] = []) {
  const ws = new WebSocket(url, { headers, ...(protocols.length ? { protocols } : {}) } as unknown as string[])
  const messages: string[] = []
  const waiting: Array<(message: string) => void> = []
  ws.onmessage = ({ data }) => {
    const waiter = waiting.shift()
    if (waiter) waiter(String(data))
    else messages.push(String(data))
  }
  const opened = new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve()
    ws.onerror = () => reject(new Error(`no socket on ${url}`))
  })
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.onclose = ({ code, reason }) => resolve({ code, reason })
  })
  const next = () =>
    messages.length
      ? Promise.resolve(messages.shift()!)
      : new Promise<string>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`no message on ${url} within 5 s`)), 5_000)
          waiting.push((message) => (clearTimeout(timer), resolve(message)))
        })
  return { ws, opened, closed, next }
}

const doorId = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)

/** The `data:` values of an event stream, one per `next()`; `next(step, seconds)` fails after `seconds` (5) without one, naming `step`. */
function eventValues(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""
  const read = async (): Promise<unknown> => {
    for (;;) {
      const end = buffer.indexOf("\n\n")
      if (end >= 0) {
        const data = buffer
          .slice(0, end)
          .split("\n")
          .find((line) => line.startsWith("data: "))
        buffer = buffer.slice(end + 2)
        if (data !== undefined) return parse(data.slice(6))
        continue
      }
      const { done, value } = await reader.read()
      if (done) throw new Error("the event stream ended")
      buffer += decoder.decode(value, { stream: true })
    }
  }
  return {
    next: (step?: string, seconds = 5) =>
      Promise.race([
        read(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`no event within ${seconds} s${step ? `: ${step}` : ""}`)), seconds * 1000),
        ),
      ]),
  }
}

/** The eviction path: the built worker behind a `HamurWebSocket` that swaps its instance for a fresh one over the same ctx on `GET /_evict`. */
async function evictable(root: string): Promise<void> {
  const server = join(root, ".output/server")
  await rename(join(server, "index.mjs"), join(server, "hamur.mjs"))
  await Bun.write(
    join(server, "index.mjs"),
    `import { DurableObject } from "cloudflare:workers";
import * as app from "./hamur.mjs";

export * from "./hamur.mjs";
export class HamurWebSocket extends DurableObject {
  #inner;
  constructor(ctx, env) {
    super(ctx, env);
    this.#inner = new app.HamurWebSocket(ctx, env);
  }
  fetch(request) {
    if (new URL(request.url).pathname !== "/_evict") return this.#inner.fetch(request);
    this.#inner = new app.HamurWebSocket(this.ctx, this.env);
    return new Response("evicted");
  }
  webSocketMessage(ws, message) { return this.#inner.webSocketMessage(ws, message); }
  webSocketClose(ws, code, reason) { return this.#inner.webSocketClose(ws, code, reason); }
  webSocketError(ws, error) { return this.#inner.webSocketError(ws, error); }
  publish(topic, data) { return this.#inner.publish(topic, data); }
}
export default {
  fetch(request, env, ctx) {
    if (new URL(request.url).pathname === "/_evict") return env.HAMUR_WS.get(env.HAMUR_WS.idFromName("hamur")).fetch(request);
    return app.default.fetch(request, env, ctx);
  },
};
`,
  )
}

if (!findWorkerd()) {
  test.skip("workerd not found; skipping (CI installs it)", () => {})
} else {
  for (const websocket of ["durable", "worker"] as const) {
    describe(`a WebSocket route on cloudflare with cloudflare.websocket "${websocket}" in workerd`, () => {
      let app: FakeApp
      let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined

      beforeAll(async () => {
        app = await createApp(
          SOCKET_APP,
          `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { websocket: ${JSON.stringify(websocket)} } }));`,
        )
        await linkPackages(app.root)
        await build(await createContext({ rootDir: app.root }))
        served = await serveWorkerd(app.root)
      }, 120_000)

      afterAll(async () => {
        await served?.stop()
        await app?.cleanup()
      }, 30_000)

      test("open, echo and close run with the route params and the middleware's context; a hook error reaches error and the socket stays open", async () => {
        const url = `${served!.origin.replace("http", "ws")}/_ws/lobby`
        const first = connect(url)
        await first.opened
        expect(await first.next()).toBe("hi lobby ada")
        first.ws.send("x")
        expect(await first.next()).toBe("echo x")
        first.ws.send("boom")
        expect(await first.next()).toBe("error boom")
        first.ws.send("y")
        expect(await first.next()).toBe("echo y")
        first.ws.close(1000, "done")
        expect((await first.closed).code).toBe(1000)

        const second = connect(url)
        await second.opened
        expect(await second.next()).toBe("hi lobby ada")
        second.ws.send("bye")
        expect(await second.closed).toEqual({ code: 4000, reason: "bye" })
      }, 30_000)

      const topicsUrl = (who: string) => `${served!.origin.replace("http", "ws")}/_topics/${who}`

      if (websocket === "durable") {
        test("of three clients, two in room: a peer's publish reaches the other subscriber only, and a route's publish reaches both", async () => {
          const [a, b, c] = [connect(topicsUrl("a")), connect(topicsUrl("b")), connect(topicsUrl("c"))]
          try {
            await Promise.all([a.opened, b.opened, c.opened])
            for (const client of [a, b]) {
              client.ws.send("join")
              expect(await client.next()).toBe("joined")
            }
            a.ws.send("say hi")
            expect(await b.next()).toBe("a: hi")
            const announced = await fetch(`${served!.origin}/_announce`)
            expect(await announced.json()).toEqual({ sent: true })
            expect(await a.next()).toBe('{"news":1}')
            expect(await b.next()).toBe('{"news":1}')
            c.ws.send("ping")
            expect(await c.next()).toBe("pong")
          } finally {
            for (const client of [a, b, c]) client.ws.close(1000)
          }
        }, 30_000)

        test("a live handler yields the object's member list; two tabs of one user count once and a closed connection leaves", async () => {
          const open = async (id: string) => {
            const stop = new AbortController()
            const input = encodeURIComponent(stringify({ topic: "room:workerd", id }, "input"))
            const response = await fetch(`${served!.origin}/_hamur/fn/${doorId("roomPresence")}?input=${input}`, {
              signal: stop.signal,
            })
            expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
            return { stop, values: eventValues(response.body!) }
          }
          const ada = await open("ada")
          try {
            expect(await ada.values.next("ada's first list")).toEqual(["ada"])
            const adaAgain = await open("ada")
            expect(await adaAgain.values.next("the second ada tab's first list")).toEqual(["ada"])
            const bob = await open("bob")
            expect(await bob.values.next("bob's first list")).toEqual(["ada", "bob"])
            expect(await ada.values.next("ada's list after bob joined")).toEqual(["ada", "bob"])
            bob.stop.abort()
            expect(await ada.values.next("ada's list after bob's connection closed", 20)).toEqual(["ada"])
            adaAgain.stop.abort()
          } finally {
            ada.stop.abort()
          }
        }, 60_000)

        test("a live handler yields what another request publishes, through the RPC subscribe of the hamur object", async () => {
          const stop = new AbortController()
          const input = encodeURIComponent(stringify({ topic: "doc:workerd" }, "input"))
          const response = await fetch(`${served!.origin}/_hamur/fn/${doorId("docEvents")}?input=${input}`, {
            signal: stop.signal,
          })
          try {
            expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
            const values = eventValues(response.body!)
            expect(await values.next()).toBe("ready")
            const yielded = values.next()
            let arrived = false
            void yielded.then(() => (arrived = true)).catch(() => {})
            for (let tries = 0; !arrived && tries < 20; tries++) {
              expect(await (await fetch(`${served!.origin}/_say?t=doc:workerd`)).json()).toEqual({ sent: true })
              await Bun.sleep(100)
            }
            expect(await yielded).toEqual({ n: 1 })
          } finally {
            stop.abort()
          }
        }, 30_000)
      } else {
        test("subscribe and peer.publish reach error with the worker-mode refusal, the socket stays open, and a route's publish answers 500", async () => {
          const client = connect(topicsUrl("a"))
          try {
            await client.opened
            client.ws.send("join")
            expect(await client.next()).toBe(`error ${new DiagnosticError(HAMUR_E2155, {}).message}`)
            client.ws.send("say hi")
            expect(await client.next()).toBe(`error ${new DiagnosticError(HAMUR_E2155, {}).message}`)
            client.ws.send("ping")
            expect(await client.next()).toBe("pong")
            expect((await fetch(`${served!.origin}/_announce`)).status).toBe(500)
          } finally {
            client.ws.close(1000)
          }
        }, 30_000)
      }

      test("jsonRpc methods answer text frames on the same peer with the upgrade's context; a plain throw is -32603 Internal error after function:error; useEvent() works and a GET memo lasts one frame; POST serves the HTTP route", async () => {
        const client = connect(`${served!.origin.replace("http", "ws")}/_rpc`)
        try {
          await client.opened
          const call = (method: string, id: number, params?: unknown) => ({
            jsonrpc: "2.0",
            method,
            ...(params === undefined ? {} : { params }),
            id,
          })
          // function:error also saw the earlier tests' handlers in this isolate; this call empties the record.
          client.ws.send(JSON.stringify(call("hooked", 0)))
          await client.next()
          client.ws.send(
            JSON.stringify([
              call("add", 1, { a: 1, b: 2 }),
              call("whoami", 2),
              call("taken", 3),
              call("boom", 4),
              { jsonrpc: "2.0", method: "add", params: { a: 0, b: 0 } },
            ]),
          )
          expect(JSON.parse(await client.next())).toEqual([
            { jsonrpc: "2.0", result: 3, id: 1 },
            { jsonrpc: "2.0", result: "ada", id: 2 },
            { jsonrpc: "2.0", error: { code: -32000, message: "Taken", data: { status: 409 } }, id: 3 },
            { jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: 4 },
          ])
          client.ws.send("{")
          expect(JSON.parse(await client.next())).toEqual({
            jsonrpc: "2.0",
            error: { code: -32700, message: "Parse error" },
            id: null,
          })
          client.ws.send(JSON.stringify([call("whereami", 5), call("hooked", 6), call("count", 7)]))
          expect(JSON.parse(await client.next())).toEqual([
            { jsonrpc: "2.0", result: "/_rpc", id: 5 },
            { jsonrpc: "2.0", result: ["taken", "boom"], id: 6 },
            { jsonrpc: "2.0", result: 1, id: 7 },
          ])
          client.ws.send(JSON.stringify(call("count", 8)))
          expect(JSON.parse(await client.next())).toEqual({ jsonrpc: "2.0", result: 2, id: 8 })
        } finally {
          client.ws.close(1000)
        }
        const answer = await fetch(`${served!.origin}/_rpc/http`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", method: "add", params: { a: 2, b: 2 }, id: "h" }),
        })
        expect(await answer.json()).toEqual({ jsonrpc: "2.0", result: 4, id: "h" })
      }, 30_000)

      test("protocol is echoed in the 101 with the hook's headers; context, readyState and CF-Connecting-IP reach the peer; a thrown 401 refuses", async () => {
        const wsUrl = (id: string) => `${served!.origin.replace("http", "ws")}/_proto/${id}`
        const client = connect(wsUrl("a"), { "cf-connecting-ip": "203.0.113.9" }, ["chat.v1", "graphql-transport-ws"])
        try {
          await client.opened
          expect(client.ws.protocol).toBe("graphql-transport-ws")
          expect(await client.next()).toBe("upgrade 1 203.0.113.9")
        } finally {
          client.ws.close(1000)
        }
        const handshake = {
          connection: "Upgrade",
          upgrade: "websocket",
          "sec-websocket-version": "13",
          "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
        }
        const offered = await fetch(`${served!.origin}/_proto/b`, {
          headers: { ...handshake, "sec-websocket-protocol": "graphql-transport-ws" },
        })
        expect([
          offered.status,
          offered.headers.get("x-upgraded"),
          offered.headers.get("sec-websocket-protocol"),
        ]).toEqual([101, "1", "graphql-transport-ws"])
        expect(offered.headers.getSetCookie().some((cookie) => cookie.startsWith("seen=1"))).toBe(true)
        expect((await fetch(`${served!.origin}/_proto/c`, { headers: handshake })).status).toBe(500)
        expect((await fetch(`${served!.origin}/_proto/deny`, { headers: handshake })).status).toBe(401)
      }, 30_000)

      test("peer.peers.size is 2 with two open clients and 1 after one closes; terminate closes with 1011", async () => {
        const wsUrl = (id: string) => `${served!.origin.replace("http", "ws")}/_peers/${id}`
        const [a, b] = [connect(wsUrl("a")), connect(wsUrl("b"))]
        try {
          await Promise.all([a.opened, b.opened])
          a.ws.send("count")
          expect(await a.next()).toBe("2")
          b.ws.close(1000)
          await b.closed
          a.ws.send("count")
          expect(await a.next()).toBe("1")
          a.ws.send("terminate")
          expect(await a.closed).toEqual({ code: 1011, reason: "terminated" })
        } finally {
          a.ws.close(1000)
          b.ws.close(1000)
        }
      }, 30_000)

      test("a client-sent x-hamur-socket does not reach the hooks", async () => {
        const spoofed = JSON.stringify({
          route: "/_ws/:room",
          params: { room: "evil" },
          context: { who: "mallory" },
          protocol: null,
        })
        const client = connect(`${served!.origin.replace("http", "ws")}/_ws/lobby`, { "x-hamur-socket": spoofed })
        await client.opened
        expect(await client.next()).toBe("hi lobby ada")
        client.ws.close(1000)
        await client.closed
      }, 30_000)

      test("a plain request gets 426, and a middleware refusal answers before any socket", async () => {
        const plain = await fetch(`${served!.origin}/_ws/lobby`)
        // workerd's HTTP layer drops the connection-level Upgrade header from a response that does not upgrade
        expect(plain.status).toBe(426)
        const refused = await fetch(`${served!.origin}/_ws/lobby?deny=1`, {
          headers: {
            connection: "Upgrade",
            upgrade: "websocket",
            "sec-websocket-version": "13",
            "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
          },
        })
        expect(refused.status).toBe(401)
      })

      test("with server.syncedState off, /_hamur/synced answers 404", async () => {
        const answer = await fetch(`${served!.origin}/_hamur/synced`)
        expect(answer.status).toBe(404)
        await answer.body?.cancel()
      })
    })
  }

  describe("a redirect rule with a constraint beside a wider one in workerd", () => {
    let app: FakeApp
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined

    beforeAll(async () => {
      app = await createApp(
        { "app/pages/index.ts": `export default () => "home";` },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", routeRules: { "/docs/**": { redirect: "/wide" }, "/docs/:page(a|b)/:fw": { redirect: "/narrow" } } }));`,
      )
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
    }, 120_000)

    afterAll(async () => {
      await served?.stop()
      await app?.cleanup()
    }, 30_000)

    test("the constrained rule answers its paths and the wide one the others", async () => {
      const narrow = await fetch(`${served!.origin}/docs/a/next`, { redirect: "manual" })
      expect(narrow.headers.get("location")).toBe("/narrow")
      const wide = await fetch(`${served!.origin}/docs/x`, { redirect: "manual" })
      expect(wide.headers.get("location")).toBe("/wide")
    }, 30_000)
  })

  describe("server.syncedState in the HamurWebSocket object in workerd", () => {
    let app: FakeApp
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    const url = () => `${served!.origin.replace("http", "ws")}/_hamur/synced`

    beforeAll(async () => {
      app = await createApp(
        SYNCED_APP,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", server: { syncedState: ${SYNCED_CONFIG} } }));`,
      )
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      await evictable(app.root)
      served = await serveWorkerd(app.root)
    }, 120_000)

    afterAll(async () => {
      await served?.stop()
      await app?.cleanup()
    }, 30_000)

    for (const [name, run] of syncedCases(url)) test(name, run, 30_000)

    test("subscriptions and values survive a fresh instance of the object over the same storage", async () => {
      const [a, b] = [syncedClient(url()), syncedClient(url())]
      try {
        await Promise.all([a.opened, b.opened])
        for (const client of [a, b]) {
          client.send({ t: "sub", room: "ev", key: "k" })
          expect(await client.next()).toEqual({ t: "val", room: "ev", key: "k" })
        }
        expect(await (await fetch(`${served!.origin}/_evict`)).text()).toBe("evicted")
        a.send({ t: "set", room: "ev", key: "k", value: { n: 1 } })
        expect(await b.next(200)).toEqual({ t: "val", room: "ev", key: "k", value: { n: 1 } })
        expect(await a.next()).toEqual({ t: "val", room: "ev", key: "k", value: { n: 1 } })
        expect(await (await fetch(`${served!.origin}/_evict`)).text()).toBe("evicted")
        const c = syncedClient(url())
        try {
          await c.opened
          c.send({ t: "sub", room: "ev", key: "k" })
          expect(await c.next()).toEqual({ t: "val", room: "ev", key: "k", value: { n: 1 } })
        } finally {
          c.close()
        }
      } finally {
        a.close()
        b.close()
      }
    }, 30_000)

    test(...syncedFullCase(url), 30_000)
  })

  describe("the HamurWebSocket object across an eviction in workerd", () => {
    let app: FakeApp
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    const roomsUrl = (who: string, query = "") => `${served!.origin.replace("http", "ws")}/_rooms/${who}${query}`

    beforeAll(async () => {
      app = await createApp(
        SOCKET_APP,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
      )
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      await evictable(app.root)
      served = await serveWorkerd(app.root)
    }, 120_000)

    afterAll(async () => {
      await served?.stop()
      await app?.cleanup()
    }, 30_000)

    test("a fresh instance over the same sockets: publish reaches both restored subscribers, the next message has the same id, params and topics, open does not run again, and peer.request has the URL only", async () => {
      const headers: Record<string, string> = { "x-test": "1" }
      const [a, b] = [connect(roomsUrl("a", "?token=t"), headers), connect(roomsUrl("b"))]
      try {
        await Promise.all([a.opened, b.opened])
        const ids = [(await a.next()).slice("open ".length), (await b.next()).slice("open ".length)]
        for (const client of [a, b]) {
          client.ws.send("join")
          expect(await client.next()).toBe("joined")
        }
        a.ws.send("state")
        const before = JSON.parse(await a.next())
        expect([before.url, before.headers > 0]).toEqual(["/_rooms/a?token=t", true])

        expect(await (await fetch(`${served!.origin}/_evict`)).text()).toBe("evicted")
        expect(await (await fetch(`${served!.origin}/_announce`)).json()).toEqual({ sent: true })
        expect([await a.next(), await b.next()]).toEqual(['{"news":1}', '{"news":1}'])
        a.ws.send("state")
        b.ws.send("state")
        expect(JSON.parse(await a.next())).toEqual({
          id: ids[0],
          who: "a",
          topics: ["room"],
          context: "ada",
          url: "/_rooms/a",
          headers: 0,
          peers: 2,
        })
        expect(JSON.parse(await b.next())).toEqual({
          id: ids[1],
          who: "b",
          topics: ["room"],
          context: "ada",
          url: "/_rooms/b",
          headers: 0,
          peers: 2,
        })
      } finally {
        a.ws.close(1000)
        b.ws.close(1000)
      }
    }, 30_000)

    test("a subscribe above the 2048-byte attachment throws HAMUR_E2156 and adds no topic, with ASCII and non-Latin-1 topics", async () => {
      for (const fill of ["fill", "fill ığüşöç"]) {
        const client = connect(roomsUrl("c"))
        try {
          await client.opened
          expect(await client.next()).toStartWith("open ")
          client.ws.send(fill)
          expect(JSON.parse(await client.next())).toEqual({
            error:
              "Error: HAMUR_E2156 WebSocket peer state of /_rooms/:who is above Cloudflare's 2048-byte socket attachment; subscribe to fewer topics; see https://server.hamur.dev/errors/HAMUR_E2156",
            added: false,
          })
        } finally {
          client.ws.close(1000)
        }
      }
    }, 30_000)

    test("a protocol ping gets a pong and calls no hook", async () => {
      const client = connect(roomsUrl("p"))
      try {
        await client.opened
        expect(await client.next()).toStartWith("open ")
        const raw = client.ws as unknown as {
          ping(data?: string): void
          addEventListener(type: "pong", listener: () => void): void
        }
        const pong = new Promise<void>((resolve) => raw.addEventListener("pong", () => resolve()))
        raw.ping("p")
        await pong
        client.ws.send("x")
        expect(await client.next()).toBe("echo x")
      } finally {
        client.ws.close(1000)
      }
    }, 30_000)
  })

  for (const library of ["react", "html"]) {
    describe(`conformance-${library} · preset cloudflare in workerd`, () => {
      let app: Fixture
      const pages = pageNames(library)

      beforeAll(async () => {
        app = await buildFixture(`conformance-${library}`, { preset: "cloudflare", serve: "workerd" })
      }, 120_000)

      afterAll(() => app?.close())

      test("K1 · / returns 200 HTML with Home in #__hamur", async () => {
        const response = await app.fetch("/")
        expect(response.status).toBe(200)
        expect(response.headers.get("content-type")).toContain("text/html")
        expect(rootContent(await response.text())).toContain("Home")
      })

      test("K2 · the default layout wraps the page", async () => {
        expect(visible(await app.html("/"))).toMatch(/<header[^>]*>Conformance<\/header>[\s\S]*Home/)
      })

      test("K3 · /blog/hello has the data of its read in markup and payload", async () => {
        const html = await app.html("/blog/hello")
        expect(visible(html)).toContain("Post: hello")
        expect(payload(html).reads["blog-slug"]).toEqual({ blogSlug: { post: "hello" } })
      })

      test("K5 · /missing returns 404 with the app's error page", async () => {
        const response = await app.fetch("/missing", { headers: { accept: "text/html" } })
        expect(response.status).toBe(404)
        const html = await response.text()
        expect(rootContent(html)).toContain("Conformance error page")
        expect(payload(html).error.status).toBe(404)
      })

      test("K6 · /boom returns 418 with the error page", async () => {
        const response = await app.fetch("/boom")
        expect(response.status).toBe(418)
        const html = await response.text()
        expect(visible(html)).toContain("Conformance error page")
        expect(payload(html).error.status).toBe(418)
      })

      test("K7 · /admin redirects to /login through the auth middleware", async () => {
        const response = await app.fetch("/admin", { redirect: "manual" })
        expect(response.status).toBe(302)
        expect(response.headers.get("location")).toBe("/login")
      })

      test.skipIf(!pages.includes("head"))("K8 · /head renders title, meta and html attributes", async () => {
        const html = await app.html("/head")
        expect(html).toContain("<title>Head · Conformance</title>")
        expect(html).toMatch(
          /<meta [^>]*name="description"[^>]*content="Conformance head"|<meta [^>]*content="Conformance head"[^>]*name="description"/,
        )
        expect(html).toMatch(/<html[^>]*\blang="tr"/)
      })

      test.skipIf(!pages.includes("state"))("K9 · /state has the value in payload and markup", async () => {
        const html = await app.html("/state")
        expect(visible(html)).toContain("State: server")
        expect(payload(html).state.greeting).toBe("server")
      })

      test("K10 · /nested/child renders the child through Outlet", async () => {
        expect(visible(await app.html("/nested/child"))).toMatch(/Parent[\s\S]*Child/)
      })

      test.each([
        ["/spa", "SPA"],
        ["/spa-rule", "SPA rule"],
        ["/spa-folder", "SPA folder"],
      ])(
        "K11 · %s, whose page needs the browser at import, returns an empty root and its title",
        async (path, title) => {
          const response = await app.fetch(path)
          expect(response.status).toBe(200)
          const html = await response.text()
          expect(rootContent(html)).toBe("")
          expect(html).toContain(`<title>${title} · Conformance</title>`)
          expect(payload(html).serverRendered).toBe(false)
        },
      )

      test("K12 · /api/hello answers JSON", async () => {
        const response = await app.fetch("/api/hello")
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ hello: "world" })
      })
    })
  }

  test("the Worker reads the shell from its bundle and streams it first, then the visitor's deferred hole", async () => {
    process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")
    const app = await buildFixture("shells-react", { preset: "cloudflare", serve: "workerd" })
    try {
      expect(await Bun.file(join(app.root, ".output/public/product/index.html")).exists()).toBe(false)
      const shells = await storedShells(app.root)
      await app.fetch("/product?warm=1", { headers: { accept: "text/html" } }).then((response) => response.text())
      for (const user of ["Ada", "Grace"])
        expectStreamedShell(shells, await readShell(app.fetch, "/product", user), user, false)
    } finally {
      await app.close()
    }
  }, 120_000)

  test("run_worker_first sends a cors path to the worker, which serves the file through env.ASSETS with the CORS headers; a public file under no rule never reaches it", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/pages/shared.ts": `export default () => "<h1>shared</h1>";`,
        "public/plain.txt": "plain\n",
        "public/shared/note.txt": "note\n",
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", routeRules: { "/shared/**": { cors: true }, "/shared": { prerender: true } }, server: { requestLog: { assets: true } } }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      expect((await Bun.file(join(app.root, ".output/wrangler.json")).json()).assets).toMatchObject({
        run_worker_first: ["/shared", "/shared.html", "/shared/*"],
        not_found_handling: "none",
      })
      served = await serveWorkerd(app.root)
      const asked = { headers: { origin: "https://a.example" } }
      for (const path of ["/shared", "/shared/index.html", "/shared/note.txt"]) {
        const answer = await fetch(`${served.origin}${path}`, asked)
        expect([path, answer.status, answer.headers.get("access-control-allow-origin")]).toEqual([path, 200, "*"])
      }
      const plain = await fetch(`${served.origin}/plain.txt`, asked)
      expect([plain.status, await plain.text(), plain.headers.get("access-control-allow-origin")]).toEqual([
        200,
        "plain\n",
        null,
      ])
      const deadline = performance.now() + 5000
      while (!served.output().includes("/shared/note.txt") && performance.now() < deadline) await Bun.sleep(50)
      expect(served.output()).toContain("GET /shared/note.txt 200")
      expect(served.output()).not.toContain("/plain.txt")
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("with run_worker_first: true a prerendered page left out of the Worker answers its file through env.ASSETS, also to a $fetch from a server route", async () => {
    const text = "about-page-text-only-the-page-module-has"
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/pages/about.ts": `export default () => "<h1>${text}</h1>";`,
        "/via": `import { $fetch } from "hamur/server";\nexport default async () => new Response(await $fetch("/about", { responseType: "text", headers: { accept: "text/html" } }), { headers: { "content-type": "text/plain" } });`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { runWorkerFirst: true }, routeRules: { "/about": { prerender: true } } }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      const { report } = await build(await createContext({ rootDir: app.root }))
      expect(report.routes.find((route) => route.path === "/about")!.serverModule).toBe(false)
      expect(await Bun.file(join(app.root, ".output/server/index.mjs")).text()).not.toContain(text)
      const file = await Bun.file(join(app.root, ".output/public/about/index.html")).text()
      expect(file).toContain(text)
      served = await serveWorkerd(app.root)
      const about = await fetch(`${served.origin}/about`, { headers: { accept: "text/html" } })
      expect([about.status, await about.text()]).toEqual([200, file])
      const via = await fetch(`${served.origin}/via`)
      expect([via.status, await via.text()]).toEqual([200, file])
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("with run_worker_first: true bypassCache in a request hook renders a prerendered page on demand; another request gets its file", async () => {
    const app = await createApp(
      BYPASS_APP,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { runWorkerFirst: true }, routeRules: { "/about": { prerender: true } } }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      const { report } = await build(await createContext({ rootDir: app.root }))
      expect(report.routes.find((route) => route.path === "/about")!.serverModule).toBe(true)
      served = await serveWorkerd(app.root)
      await expectBypassed(served.origin, await Bun.file(join(app.root, ".output/public/about/index.html")).text())
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test('under notFoundMode "fuzzy" the pages without params under a not-found component leave the Worker and their files answer; a 404 below them shows the layout and that component', async () => {
    const app = await createApp(NOT_FOUND_DOCS, notFoundDocsConfig("cloudflare", "fuzzy"))
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      const { report } = await build(await createContext({ rootDir: app.root }))
      expect(report.routes.filter((route) => route.serverModule).map((route) => route.path)).toEqual([
        "/",
        "/docs/:slug",
      ])
      const code = await serverCode(app.root)
      const { pages, kept, missing } = NOT_FOUND_TEXTS
      expect([...pages, ...kept].map((text) => [text, code.includes(text)])).toEqual([
        ...pages.map((text) => [text, false]),
        ...kept.map((text) => [text, true]),
      ])
      served = await serveWorkerd(app.root)
      const html = { headers: { accept: "text/html" } }
      for (const [path, file] of NOT_FOUND_FILES) {
        const written = await Bun.file(join(app.root, ".output/public", file)).text()
        const answer = await fetch(`${served.origin}${path}`, html)
        expect([path, answer.status, (await answer.text()) === written]).toEqual([path, 200, true])
      }
      const listed = await fetch(`${served.origin}/docs/b`, html)
      expect([listed.status, (await listed.text()).includes("docs-slug-page-text b")]).toEqual([200, true])
      for (const path of ["/docs/zzz", "/docs/x/y"]) {
        const answer = await fetch(`${served.origin}${path}`, html)
        expect([path, answer.status, (await answer.text()).includes(missing)]).toEqual([path, 404, true])
      }
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("an exact basicAuth rule under trailingSlash always answers 401 at /admin/, which the assets would otherwise serve", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/pages/admin.ts": `export default () => "<h1>admin</h1>";`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", app: { trailingSlash: "always" }, routeRules: { "/admin": { prerender: true, basicAuth: { username: "a", password: "pw" } } } }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      for (const path of ["/admin/", "/admin/index.html", "/admin/_payload.json"]) {
        const refused = await fetch(`${served.origin}${path}`, { redirect: "manual" })
        expect([path, refused.status, refused.headers.get("www-authenticate")?.startsWith("Basic")]).toEqual([
          path,
          401,
          true,
        ])
      }
      const headers = { authorization: `Basic ${btoa("a:pw")}` }
      for (const path of ["/admin/", "/admin/_payload.json"])
        expect([path, (await fetch(`${served.origin}${path}`, { headers })).status]).toEqual([path, 200])
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("a Durable Object class of defineServer exports is bound and counts 1 then 2", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "wrangler.json": JSON.stringify({ migrations: [{ tag: "v1", new_sqlite_classes: ["Counter"] }] }),
        "server/counter.ts": `import { DurableObject } from "cloudflare:workers";\nexport class Counter extends DurableObject {\n  async fetch() {\n    const count = ((await this.ctx.storage.get("count")) ?? 0) + 1;\n    await this.ctx.storage.put("count", count);\n    return new Response(String(count));\n  }\n}\n`,
        "server/index.ts": `import { defineServer } from "hamur/server";\nimport { Counter } from "./counter.ts";\nexport default defineServer({ exports: { Counter } });\n`,
        "GET /count": `export default (event) => {\n  const counters = event.runtime.env.COUNTER;\n  return counters.get(counters.idFromName("one")).fetch("https://counter/");\n};\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      for (const expected of ["1", "2"]) expect(await (await fetch(`${served.origin}/count`)).text()).toBe(expected)
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("a server plugin reads a KV binding through useRuntimeEnv() at the first request", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "wrangler.json": JSON.stringify({ kv_namespaces: [{ binding: "KV", id: "kv-test" }] }),
        "server/read-env.ts": `import { useRuntimeEnv } from "hamur/server";\nexport let seen = "not yet";\nexport const readEnv = async () => {\n  await useRuntimeEnv().KV.put("greeting", "hello");\n  seen = await useRuntimeEnv().KV.get("greeting");\n};\n`,
        "server/seen.ts": `import { defineHandler } from "hamur/server";\nimport { seen } from "./read-env.ts";\nexport const readSeen = defineHandler({ route: "/seen", method: "GET", raw: true, handler: () => new Response(seen) });\n`,
        "server/index.ts": `import { defineServer } from "hamur/server";\nimport { readEnv } from "./read-env.ts";\nexport { readSeen } from "./seen.ts";\nexport default defineServer({ plugins: [readEnv] });\n`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      expect(await (await fetch(`${served.origin}/seen`)).text()).toBe("hello")
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("a pipeline with a stage of its own answers /health, the rest goes through it, and the missing routeRules() warns once", async () => {
    const app = await createApp(COMPOSED_APP, pipelineConfig("cloudflare"))
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      expect(await (await fetch(`${served.origin}/health`)).text()).toBe("ok")
      expect(await (await fetch(`${served.origin}/greet`)).text()).toBe("hello")
      for (let i = 0; i < 3; i++) {
        const home = await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })
        expect(await home.text()).toContain("home")
        expect(home.headers.get("x-rule")).toBeNull()
      }
      expect(await (await fetch(`${served.origin}/warnings`)).json()).toEqual([
        diagnostic("HAMUR_W2023", ROUTE_RULES_WARNING),
      ])
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("a fetch written by hand answers /health and the default pipeline the rest, route rules included", async () => {
    const app = await createApp(DELEGATING_APP, pipelineConfig("cloudflare"))
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      expect(await (await fetch(`${served.origin}/health`)).text()).toBe("ok")
      expect(await (await fetch(`${served.origin}/greet`)).text()).toBe("hello")
      const home = await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })
      expect(await home.text()).toContain("home")
      expect(home.headers.get("x-rule")).toBe("1")
      expect(await (await fetch(`${served.origin}/warnings`)).json()).toEqual([])
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("renderMarkdownAst gives in workerd the string it gives in Bun", async () => {
    const app = await createApp(
      MARKDOWN_APP,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      expect(await (await fetch(`${served.origin}/md`)).text()).toBe(MARKDOWN_HTML)
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("sendPush in workerd sends the RFC 8291 body and a VAPID JWT that verify, and 410 is gone", async () => {
    const app = await createApp(
      PUSH_ROUTES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare" }));`,
    )
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      const vapid = { subject: "mailto:push@example.com", ...(await generateVapidKeys()) }
      for (const [status, gone] of [
        [201, false],
        [410, true],
      ] as const) {
        const response = await fetch(`${served.origin}/push`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: pushRequest(vapid, status),
        })
        expect(await readSent((await response.json()) as SentPush)).toMatchObject({
          result: { status, gone },
          url: PUSH_RFC.endpoint,
          method: "POST",
          headers: { ttl: "60", urgency: "high", topic: "news", "content-encoding": "aes128gcm" },
          vapid: {
            k: vapid.publicKey,
            verified: true,
            claims: { aud: "https://push.example.net", sub: vapid.subject },
          },
          decrypted: PUSH_RFC.plaintext,
        })
      }
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("sendMail in workerd sends through cloudflare:sockets with STARTTLS, one connection per send", async () => {
    const certificate = await createDevCertificate(["localhost"], new Date())
    const smtp = startSmtpServer({ starttls: certificate, auth: "PLAIN" })
    const app = await createApp(SMTP_APP, smtpConfig("cloudflare", smtp.port))
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root, SMTP_ENV, certificate.cert)
      for (let sent = 0; sent < 2; sent++)
        expect(await (await fetch(`${served.origin}/send`, { method: "POST" })).text()).toBe("sent")
      expect(smtp.messages).toHaveLength(2)
      for (const message of smtp.messages) expect(verifyDkim(message, SMTP_DKIM_RECORDS)).toBe("pass")
      expect(smtp.sessions).toHaveLength(4)
    } finally {
      await served?.stop()
      await app.cleanup()
      smtp.stop()
    }
  }, 120_000)

  test("a notification's broadcast reaches the live handler of its recipient in workerd, and no one else's", async () => {
    const app = await createApp(await broadcastApp(), broadcastConfig("cloudflare"))
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      const [first, ...messages] = await adasStream(served.origin)
      expect(first).toBe(null)
      expect(messages).not.toBeEmpty()
      for (const message of messages)
        expect(message).toEqual({ notification: "invoice-paid", data: { invoiceId: "1", for: "ada" } })
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)

  test("sendMail in workerd sends one raw MIME message per recipient through the send_email binding", async () => {
    const app = await createApp(CLOUDFLARE_MAIL_APP, cloudflareMailConfig)
    let served: Awaited<ReturnType<typeof serveWorkerd>> | undefined
    try {
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      served = await serveWorkerd(app.root)
      expect(await (await fetch(`${served.origin}/send`, { method: "POST" })).text()).toBe("sent")
      const sent = (await (await fetch(`${served.origin}/sent`)).json()) as Array<{
        from: string
        to: string
        raw: string
      }>
      expect(sent.map((message) => message.to)).toEqual(["ada@x.dev", "bob@x.dev", "eve@x.dev"])
      for (const message of sent) {
        expect(message.from).toBe("hello@acme.dev")
        expect(message.raw).toContain("Subject: Hi")
        expect(message.raw).not.toMatch(/^Bcc:/im)
      }
      expect(new Set(sent.map((message) => message.raw)).size).toBe(1)
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 120_000)
}
