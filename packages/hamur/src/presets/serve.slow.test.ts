import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readFile, rm, stat, utimes } from "node:fs/promises"
import { join } from "node:path"
import { brotliDecompressSync } from "node:zlib"
import { createApp, freePort, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext, type Manifest } from "../build/context.ts"
import { createFetch } from "../server/fetch.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { sharedClientFiles } from "./static-routes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const files = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "app/pages/about.ts": `export default () => "<h1>about rendered</h1>";`,
  "POST /api/echo": `export default async (event) => ({ body: await event.request.text() });`,
  "/api/cookies": `export default () => {
  const headers = new Headers({ "x-custom": "1" });
  headers.append("set-cookie", "a=1; Path=/");
  headers.append("set-cookie", "b=2; Path=/");
  return new Response("ok", { status: 201, headers });
};`,
  "/api/nocontent": `import { setResponseStatus } from "hamur/server";
export default (event) => { setResponseStatus(event, 204); return { ok: true }; };`,
  "/api/ip": `import { getRequestIP } from "hamur/server";
export default (event) => ({ ip: getRequestIP(event) ?? null });`,
  "server/utils/aborted.ts": `export const state = { aborted: false };`,
  "/api/events": `import { state } from "../utils/aborted.ts";
export default (event) => {
  let timer;
  event.request.signal.addEventListener("abort", () => { clearInterval(timer); state.aborted = true; });
  return new ReadableStream({
    start(controller) {
      let n = 0;
      timer = setInterval(() => controller.enqueue(new TextEncoder().encode("tick " + ++n + "\\n")), 5);
    },
  });
};`,
  "server/utils/created.ts": `export const created = { aborts: 0, sleepEnded: 0 };`,
  "/api/created": `import { createStream } from "hamur/server";
export default (event) => createStream(event, async (s) => {
  await s.write("one");
  await s.sleep(50);
  await s.write("two");
  await s.sleep(50);
  await s.write(new TextEncoder().encode("three"));
}, { type: "text/plain; charset=utf-8" });`,
  "/api/created-abort": `import { createStream } from "hamur/server";
import { created } from "../utils/created.ts";
export default (event) => createStream(event, async (s) => {
  s.onAbort(() => void created.aborts++);
  await s.write("first");
  await s.sleep(30000);
  created.sleepEnded++;
});`,
  "/api/created-state": `import { created } from "../utils/created.ts";
export default () => created;`,
  "/api/quiet": `import { createEventStream } from "hamur/server";
export default (event) => {
  const stream = createEventStream(event);
  stream.push("first");
  const timer = setTimeout(() => { stream.push("second"); stream.close(); }, 14000);
  event.request.signal.addEventListener("abort", () => clearTimeout(timer));
  return stream.send();
};`,
  "public/big.txt": "compress me ".repeat(200),
  "public/small.txt": "tiny",
  "public/.env": "SECRET=1",
  "public/.git/config": "[core]",
  "public/a/.hidden": "x",
  "public/.well-known/security.txt": "Contact: mailto:a@example.com\n",
  "public/data.txt": "0123456789",
  "plugin close": `import { writeFileSync } from "node:fs";
export default (server) => { server.hooks.hook("close", () => writeFileSync("closed.txt", "closed")); };`,
  "/api/slow": `export default async () => { await new Promise((resolve) => setTimeout(resolve, 300)); return { slow: true }; };`,
  "/api/aborted": `import { state } from "../utils/aborted.ts";
export default () => state;`,
  "server/utils/early.ts": `export const early = { sse: { opened: 0, closed: 0 }, stream: { started: 0, cancelled: 0 }, streams: [] };`,
  "/api/sse-slow": `import { createEventStream } from "hamur/server";
import { early } from "../utils/early.ts";
export default async (event) => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  const stream = createEventStream(event, { heartbeat: false });
  early.sse.opened++;
  early.streams.push(stream);
  stream.onClosed(() => void early.sse.closed++);
  void stream.push("first");
  return stream.send();
};`,
  "/api/stream-slow": `import { early } from "../utils/early.ts";
export default async () => {
  await new Promise((resolve) => setTimeout(resolve, 100));
  return new ReadableStream({
    start(controller) {
      early.stream.started++;
      controller.enqueue(new TextEncoder().encode("first\\n"));
    },
    cancel() {
      early.stream.cancelled++;
    },
  });
};`,
  "/api/early": `import { early } from "../utils/early.ts";
export default () => ({ sse: early.sse, stream: early.stream });`,
  "/api/broadcast": `import { early } from "../utils/early.ts";
export default async () => {
  await Promise.all(early.streams.map((stream) => stream.push("broadcast")));
  return { sent: early.streams.length };
};`,
  "server/utils/ticks.ts": `export const ticks = { finally: 0, lastIds: [] };`,
  "/api/ticks": `import { createEventStream } from "hamur/server";
export default (event) => createEventStream(event, async function* () {
  for (let n = 1; n <= 3; n++) yield { data: { n }, id: String(n) };
});`,
  "/api/ticks-forever": `import { createEventStream } from "hamur/server";
import { ticks } from "../utils/ticks.ts";
export default (event) => createEventStream(event, async function* () {
  try {
    for (let n = 1; ; n++) {
      yield { data: n };
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  } finally {
    ticks.finally++;
  }
}, { heartbeat: false });`,
  "/api/ticks-resume": `import { createEventStream, getRequestHeader } from "hamur/server";
import { ticks } from "../utils/ticks.ts";
export default (event) => {
  const last = getRequestHeader(event, "last-event-id");
  ticks.lastIds.push(last ?? null);
  if (last === undefined) {
    const stream = createEventStream(event, { heartbeat: false });
    void stream.push({ n: 1 }, { id: "1", retry: 10 });
    stream.close();
    return stream.send();
  }
  return createEventStream(event, async function* () {
    yield { data: { n: Number(last) + 1 }, id: String(Number(last) + 1) };
  });
};`,
  "/api/ticks-state": `import { ticks } from "../utils/ticks.ts";
export default () => ticks;`,
}

const config = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: { "/about": { prerender: true } }, server: { health: true }, build: { compressPublic: true } }));`

const running: { runtime: "bun" | "node"; app?: FakeApp; served?: ServedOutput }[] = []
const quiet: Record<string, Promise<string>> = {}

afterAll(async () => {
  for (const { app, served } of running) {
    await served?.stop()
    await app?.cleanup()
  }
})

for (const runtime of ["bun", "node"] as const) {
  describe(`the ${runtime} preset run by ${runtime}`, () => {
    const state: { runtime: "bun" | "node"; app?: FakeApp; served?: ServedOutput } = { runtime }
    running.push(state)
    let app: FakeApp
    let served: ServedOutput

    test("builds, prerenders /about and serves on PORT and HOST", async () => {
      app = state.app = await createApp(files, config(runtime))
      await build(await createContext({ rootDir: app.root }))
      expect(await Bun.file(join(app.root, ".output/public/about/index.html")).text()).toContain("about rendered")
      await Bun.write(join(app.root, ".output/public/about/index.html"), "<p>about from the prerendered file</p>")
      // compressPublic wrote siblings of the rendered file once it reached 1 KiB; the server prefers them to the rewritten one.
      for (const coding of ["br", "zst", "gz"])
        await rm(join(app.root, `.output/public/about/index.html.${coding}`), { force: true })
      served = state.served = await serveOutput(app.root, runtime)
      quiet[runtime] = fetch(`${served.origin}/api/quiet`).then((response) => response.text())
      quiet[runtime].catch(() => {})
      const home = await fetch(`${served.origin}/`)
      expect(home.status).toBe(200)
      expect(await home.text()).toContain("<h1>home</h1>")
    })

    test("a prerendered page is answered from <path>/index.html", async () => {
      for (const path of ["/about", "/about/"]) {
        const response = await fetch(`${served.origin}${path}`)
        expect(response.status).toBe(200)
        expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
        expect(response.headers.get("cache-control")).toBe("max-age=0, must-revalidate")
        expect(await response.text()).toBe("<p>about from the prerendered file</p>")
      }
      const etag = (await fetch(`${served.origin}/about`)).headers.get("etag")!
      expect((await fetch(`${served.origin}/about`, { headers: { "if-none-match": etag } })).status).toBe(304)
    })

    test("public files carry Content-Length and answer one byte range", async () => {
      const head = await fetch(`${served.origin}/data.txt`, { method: "HEAD" })
      expect(head.headers.get("content-length")).toBe("10")
      expect(head.headers.get("transfer-encoding")).toBeNull()
      expect(head.headers.get("accept-ranges")).toBe("bytes")
      const part = await fetch(`${served.origin}/data.txt`, { headers: { range: "bytes=0-3" } })
      expect(part.status).toBe(206)
      expect(part.headers.get("content-range")).toBe("bytes 0-3/10")
      expect(await part.text()).toBe("0123")
      const tail = await fetch(`${served.origin}/data.txt`, { headers: { range: "bytes=-2" } })
      expect(await tail.text()).toBe("89")
      const past = await fetch(`${served.origin}/data.txt`, { headers: { range: "bytes=999999-" } })
      expect(past.status).toBe(416)
      expect(past.headers.get("content-range")).toBe("bytes */10")
    })

    test("a public/ dotfile is neither published nor served; .well-known/ is", async () => {
      for (const path of ["/.env", "/%2eenv", "/%2Eenv", "/a/.hidden", "/.git/config"]) {
        const response = await fetch(`${served.origin}${path}`)
        expect(response.status).toBe(404)
        expect(await response.text()).not.toMatch(/SECRET|\[core\]/)
        const page = await fetch(`${served.origin}${path}`, { headers: { accept: "text/html" } })
        expect(page.status).toBe(404)
        expect(await page.text()).not.toMatch(/SECRET|\[core\]/)
      }
      const wellKnown = await fetch(`${served.origin}/.well-known/security.txt`)
      expect(wellKnown.status).toBe(200)
      expect(await wellKnown.text()).toBe("Contact: mailto:a@example.com\n")
    })

    test("a file added to .output/public/ after the build is not served: the asset table lists the files", async () => {
      await Bun.write(join(app.root, ".output/public/late.txt"), "added after the build")
      expect((await fetch(`${served.origin}/late.txt`)).status).toBe(404)
      expect((await fetch(`${served.origin}/missing.txt`)).status).toBe(404)
      expect((await fetch(`${served.origin}/small.txt`)).status).toBe(200)
      expect((await fetch(`${served.origin}/SMALL.TXT`)).status).toBe(404)
    })

    test("request bodies reach server routes", async () => {
      const response = await fetch(`${served.origin}/api/echo`, { method: "POST", body: "hello" })
      expect(await response.json()).toEqual({ body: "hello" })
    })

    test("getRequestIP is the socket's client address", async () => {
      const { ip } = (await (await fetch(`${served.origin}/api/ip`)).json()) as { ip: string | null }
      expect(ip).toMatch(/^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/)
    })

    test("status, headers and every set-cookie go out", async () => {
      const response = await fetch(`${served.origin}/api/cookies`)
      expect(response.status).toBe(201)
      expect(response.headers.get("x-custom")).toBe("1")
      expect(response.headers.getSetCookie()).toEqual(["a=1; Path=/", "b=2; Path=/"])
    })

    test("a handler that sets 204 and returns a value answers 204 with no body", async () => {
      const response = await fetch(`${served.origin}/api/nocontent`)
      expect(response.status).toBe(204)
      expect(await response.text()).toBe("")
    })

    test("a streamed body arrives in parts and a client disconnect aborts the request", async () => {
      const controller = new AbortController()
      const response = await fetch(`${served.origin}/api/events`, { signal: controller.signal })
      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let text = ""
      while (!text.includes("tick 2")) text += decoder.decode((await reader.read()).value)
      controller.abort()
      let aborted = false
      for (let i = 0; i < 100 && !aborted; i++) {
        await Bun.sleep(10)
        aborted = ((await (await fetch(`${served.origin}/api/aborted`)).json()) as { aborted: boolean }).aborted
      }
      expect(aborted).toBe(true)
    })

    type Early = { sse: { opened: number; closed: number }; stream: { started: number; cancelled: number } }
    const early = async () => (await (await fetch(`${served.origin}/api/early`)).json()) as Early

    test("50 clients aborting 10 ms after sending leave 0 open streams, and a broadcast to them answers", async () => {
      const { hostname, port } = new URL(served.origin)
      const attempt = async (path: string) => {
        const socket = await Bun.connect({ hostname, port: Number(port), socket: { data() {} } })
        socket.write(`GET ${path} HTTP/1.1\r\nHost: ${hostname}\r\n\r\n`)
        await Bun.sleep(10)
        socket.end()
      }
      await Promise.all(
        Array.from({ length: 50 }, () => [attempt("/api/sse-slow"), attempt("/api/stream-slow")]).flat(),
      )
      let counts = await early()
      for (
        const deadline = Date.now() + 10_000;
        counts.sse.closed + counts.stream.cancelled < 100 && Date.now() < deadline;
        counts = await early()
      )
        await Bun.sleep(50)
      expect([runtime, counts.sse.opened, counts.stream.started]).toEqual([runtime, 50, 50])
      expect([runtime, counts.sse.closed, counts.stream.cancelled]).toEqual([runtime, 50, 50])
      const broadcast = (await (await fetch(`${served.origin}/api/broadcast`)).json()) as { sent: number }
      expect(broadcast.sent).toBe(50)
    })

    test("an abort after the first chunk still closes the stream", async () => {
      const before = await early()
      for (const path of ["/api/sse-slow", "/api/stream-slow"]) {
        const controller = new AbortController()
        const reader = (await fetch(`${served.origin}${path}`, { signal: controller.signal })).body!.getReader()
        await reader.read()
        controller.abort()
      }
      let after = before
      for (
        let i = 0;
        i < 50 && after.sse.closed + after.stream.cancelled < before.sse.closed + before.stream.cancelled + 2;
        i++
      ) {
        await Bun.sleep(10)
        after = await early()
      }
      expect([after.sse.opened - before.sse.opened, after.sse.closed - before.sse.closed]).toEqual([1, 1])
      expect([after.stream.started - before.stream.started, after.stream.cancelled - before.stream.cancelled]).toEqual([
        1, 1,
      ])
    })

    test("createStream writes three strings 50 ms apart as three chunks with its headers", async () => {
      const response = await fetch(`${served.origin}/api/created`)
      expect([
        response.headers.get("content-type"),
        response.headers.get("cache-control"),
        response.headers.get("x-accel-buffering"),
      ]).toEqual(["text/plain; charset=utf-8", "no-cache", "no"])
      const reader = response.body!.getReader()
      const chunks: string[] = []
      for (;;) {
        const step = await reader.read()
        if (step.done) break
        chunks.push(new TextDecoder().decode(step.value))
      }
      expect(chunks).toEqual(["one", "two", "three"])
    })

    test("a client that goes after the first chunk runs onAbort once and makes sleep resolve", async () => {
      const controller = new AbortController()
      const response = await fetch(`${served.origin}/api/created-abort`, { signal: controller.signal })
      expect(response.headers.get("content-type")).toBe("application/octet-stream")
      const reader = response.body!.getReader()
      expect(new TextDecoder().decode((await reader.read()).value)).toBe("first")
      controller.abort()
      let state = { aborts: 0, sleepEnded: 0 }
      for (let i = 0; i < 100 && (state.aborts < 1 || state.sleepEnded < 1); i++) {
        await Bun.sleep(20)
        state = (await (await fetch(`${served.origin}/api/created-state`)).json()) as typeof state
      }
      await Bun.sleep(100)
      state = (await (await fetch(`${served.origin}/api/created-state`)).json()) as typeof state
      expect([runtime, state]).toEqual([runtime, { aborts: 1, sleepEnded: 1 }])
    })

    const ticks = async () =>
      (await (await fetch(`${served.origin}/api/ticks-state`)).json()) as {
        finally: number
        lastIds: (string | null)[]
      }

    test("the generator form of createEventStream sends three events in order, then event: end", async () => {
      const response = await fetch(`${served.origin}/api/ticks`)
      expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
      expect([runtime, await response.text()]).toEqual([
        runtime,
        'id: 1\ndata: {"n":1}\n\nid: 2\ndata: {"n":2}\n\nid: 3\ndata: {"n":3}\n\nevent: end\ndata: \n\n',
      ])
    })

    test("a client that leaves a generator stream runs its finally once", async () => {
      const before = (await ticks()).finally
      const controller = new AbortController()
      const reader = (
        await fetch(`${served.origin}/api/ticks-forever`, { signal: controller.signal })
      ).body!.getReader()
      await reader.read()
      controller.abort()
      let after = before
      for (let i = 0; i < 100 && after === before; i++) {
        await Bun.sleep(20)
        after = (await ticks()).finally
      }
      await Bun.sleep(50)
      expect([runtime, (await ticks()).finally - before]).toEqual([runtime, 1])
    })

    test("$fetch.stream reconnects after the server's retry and the server reads the last id in Last-Event-ID", async () => {
      const seen: unknown[] = []
      for await (const event of createFetch().stream(`${served.origin}/api/ticks-resume`))
        seen.push([event.data, event.id])
      expect([runtime, seen]).toEqual([
        runtime,
        [
          [{ n: 1 }, "1"],
          [{ n: 2 }, "2"],
        ],
      ])
      expect([runtime, (await ticks()).lastIds.slice(-2)]).toEqual([runtime, [null, "1"]])
    })

    test("200 concurrent HEAD requests on an event-stream route answer 200 and every stream closes", async () => {
      const before = await early()
      const statuses = await Promise.all(
        Array.from({ length: 200 }, () =>
          fetch(`${served.origin}/api/sse-slow`, { method: "HEAD" }).then((response) => response.status),
        ),
      )
      expect(statuses.every((status) => status === 200)).toBe(true)
      let after = before
      for (let i = 0; i < 100 && after.sse.closed - before.sse.closed < 200; i++) {
        await Bun.sleep(10)
        after = await early()
      }
      expect([runtime, after.sse.opened - before.sse.opened, after.sse.closed - before.sse.closed]).toEqual([
        runtime,
        200,
        200,
      ])
    })

    test("build.compressPublic writes .br, .gz and .zst, served by Accept-Encoding, br first", async () => {
      const text = "compress me ".repeat(200)
      expect(await Bun.file(join(app.root, ".output/public/big.txt.gz")).exists()).toBe(true)
      expect(await Bun.file(join(app.root, ".output/public/small.txt.gz")).exists()).toBe(false)
      const get = (encoding?: string) =>
        fetch(`${served.origin}/big.txt`, {
          headers: encoding ? { "accept-encoding": encoding } : {},
          decompress: false,
        })
      const gzip = await get("gzip")
      expect([gzip.headers.get("content-encoding"), gzip.headers.get("vary")]).toEqual(["gzip", "Accept-Encoding"])
      expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await gzip.arrayBuffer())))).toBe(text)
      const zstd = await get("gzip, zstd")
      expect(zstd.headers.get("content-encoding")).toBe("zstd")
      expect(new TextDecoder().decode(Bun.zstdDecompressSync(new Uint8Array(await zstd.arrayBuffer())))).toBe(text)
      const br = await get("gzip, br, zstd")
      expect([br.headers.get("content-encoding"), br.headers.get("vary")]).toEqual(["br", "Accept-Encoding"])
      expect(new TextDecoder().decode(brotliDecompressSync(new Uint8Array(await br.arrayBuffer())))).toBe(text)
      expect((await get("gzip, br;q=0, zstd")).headers.get("content-encoding")).toBe("zstd")
      const identity = await get("identity")
      expect(identity.headers.get("content-encoding")).toBeNull()
      expect(await identity.text()).toBe(text)
    })

    test("Vary: Accept-Encoding is on the identity 200, 206, 304 and HEAD of a file with a variant, and on none without one", async () => {
      const url = `${served.origin}/big.txt`
      const identity = await fetch(url, { decompress: false })
      const tag = identity.headers.get("etag")!
      expect([identity.status, identity.headers.get("vary"), identity.headers.get("content-encoding")]).toEqual([
        200,
        "Accept-Encoding",
        null,
      ])
      expect(tag.startsWith('"')).toBe(true)
      const answers = await Promise.all([
        fetch(url, { headers: { range: "bytes=0-3" }, decompress: false }),
        fetch(url, { headers: { "if-none-match": tag }, decompress: false }),
        fetch(url, { method: "HEAD", decompress: false }),
      ])
      expect(answers.map((response) => [response.status, response.headers.get("vary")])).toEqual([
        [206, "Accept-Encoding"],
        [304, "Accept-Encoding"],
        [200, "Accept-Encoding"],
      ])
      for (const path of ["/small.txt", "/data.txt"]) {
        const plain = await fetch(`${served.origin}${path}`, {
          headers: { "accept-encoding": "gzip, br, zstd" },
          decompress: false,
        })
        expect([path, plain.headers.get("vary"), plain.headers.get("content-encoding")]).toEqual([path, null, null])
      }
    })
  })
}

const sizeFiles = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "POST /api/size": `export default async (event) => ({ bytes: (await event.request.arrayBuffer()).byteLength });`,
  "POST /api/read": `import { readBody } from "hamur/server";
export default async (event) => ({ length: String(await readBody(event)).length });`,
  "POST /api/cancel": `export default async (event) => {
  await event.request.body.cancel();
  return { cancelled: true };
};`,
  "POST /api/ignore": `export default () => ({ ignored: true });`,
  "POST /api/late": `export default (event) => {
  setTimeout(() => event.request.body.cancel().catch(() => {}), 50);
  return { late: true };
};`,
  "POST /api/mark": `export default () => ({ marks: (globalThis.marks = (globalThis.marks ?? 0) + 1) });`,
}

/** Sends a `POST` of `size` bytes over a plain socket and reads nothing before all of it is written, or before `readAfter` bytes. */
const uploadClient = `
import { connect } from "node:net";
const { port, path, how, size, readAfter = size, behind = "" } = JSON.parse(process.argv[1]);
const socket = connect({ port, host: "127.0.0.1", allowHalfOpen: true });
const started = performance.now();
let answer = "", error = null, ended = false, sent = 0;
socket.pause();
socket.on("data", (chunk) => (answer += chunk));
socket.on("error", (cause) => (error = cause.code));
socket.on("end", () => ((ended = true), sent === size && socket.end()));
socket.on("close", () => {
  const ms = performance.now() - started;
  console.log(JSON.stringify({ statuses: [...answer.matchAll(/HTTP\\/1\\.1 (\\d+)/g)].map((found) => Number(found[1])), whole: ended, error, sent, ms }));
});
const room = () =>
  new Promise((resolve) => {
    const done = () => (socket.off("drain", done), socket.off("close", done), resolve());
    socket.on("drain", done);
    socket.on("close", done);
  });
const block = Buffer.alloc(65536, 97);
const framing = how === "length" ? "content-length: " + size : "transfer-encoding: chunked";
socket.write("POST " + path + " HTTP/1.1\\r\\nhost: localhost\\r\\nconnection: close\\r\\n" + framing + "\\r\\n\\r\\n");
while (sent < size && !socket.destroyed) {
  const part = how === "length" ? block : Buffer.concat([Buffer.from("10000\\r\\n"), block, Buffer.from("\\r\\n")]);
  if (!socket.write(part)) await room();
  if (!socket.destroyed) sent += block.length;
  if (sent >= readAfter) socket.resume();
}
if (!socket.destroyed) {
  socket.write((how === "length" ? "" : "0\\r\\n\\r\\n") + behind);
  if (ended) socket.end();
  socket.resume();
}
`

const uploadFiles = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "POST /api/upload": `import { mkdtemp, open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import v8 from "node:v8";
import vm from "node:vm";
import { readMultipart } from "hamur/server";
function collector() {
  if (process.versions.bun) return () => Bun.gc(true);
  v8.setFlagsFromString("--expose-gc");
  return vm.runInNewContext("gc");
}
export default async (event) => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-upload-"));
  // Chunks that are read and not collected yet are no memory the reader holds.
  const collect = collector();
  let collected = 0;
  try {
    collect();
    const before = process.memoryUsage().rss;
    let peak = before;
    let written = 0;
    const form = await readMultipart(event, {
      maxBodySize: 400 * 1048576,
      onFile: async (file) => {
        const handle = await open(join(dir, "upload.bin"), "w");
        try {
          for await (const chunk of file.stream) {
            await handle.write(chunk);
            written += chunk.byteLength;
            if (written - collected >= 8 * 1048576) {
              collected = written;
              collect();
            }
            peak = Math.max(peak, process.memoryUsage().rss);
          }
        } finally {
          await handle.close();
        }
        return "file:" + file.name;
      },
    });
    return { grew: peak - before, written, entries: [...form.entries()].map(([name, value]) => [name, String(value)]) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};`,
}

for (const runtime of ["bun", "node"] as const) {
  describe(`server.maxRequestBodySize on the ${runtime} preset run by ${runtime}`, () => {
    const three = new Uint8Array(3 * 1048576).fill(97)
    const chunked = () =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          for (let at = 0; at < three.length; at += 65536) controller.enqueue(three.subarray(at, at + 65536))
          controller.close()
        },
      })
    const post = (origin: string, path: string, how: "length" | "chunked") =>
      fetch(
        `${origin}${path}`,
        how === "length"
          ? { method: "POST", body: three }
          : ({ method: "POST", body: chunked(), duplex: "half" } as RequestInit),
      )
    const apps: { app: FakeApp; served: ServedOutput }[] = []

    const start = async (server: string) => {
      const app = await createApp(
        sizeFiles,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(runtime)}, server: ${server} }));`,
      )
      await build(await createContext({ rootDir: app.root }))
      const served = await serveOutput(app.root, runtime)
      apps.push({ app, served })
      return served.origin
    }

    afterAll(async () => {
      for (const { app, served } of apps) {
        served.kill("SIGKILL")
        await served.exited
        await app.cleanup()
      }
    })

    test("a 3 MB body read from event.request answers 413 above a cap of 1 MiB, with Content-Length and chunked", async () => {
      const origin = await start("{ maxRequestBodySize: 1048576 }")
      for (const how of ["length", "chunked"] as const) {
        const response = await post(origin, "/api/size", how)
        expect([runtime, how, response.status]).toEqual([runtime, how, 413])
      }
      const small = await fetch(`${origin}/api/size`, { method: "POST", body: new Uint8Array(1000) })
      expect(await small.json()).toEqual({ bytes: 1000 })
    }, 60_000)

    test("the default cap of 134217728 lets the 3 MB body through, with Content-Length and chunked", async () => {
      const origin = await start("{}")
      for (const how of ["length", "chunked"] as const) {
        const response = await post(origin, "/api/size", how)
        expect([runtime, how, response.status, await response.json()]).toEqual([
          runtime,
          how,
          200,
          { bytes: three.length },
        ])
      }
    }, 60_000)

    test("readBody answers 413 above server.maxBodySize while the request cap is higher", async () => {
      const origin = await start("{ maxBodySize: 1048576 }")
      const small = await fetch(`${origin}/api/read`, { method: "POST", body: "x".repeat(1000) })
      expect(await small.json()).toEqual({ length: 1000 })
      const response = await post(origin, "/api/read", "length")
      expect([runtime, response.status]).toEqual([runtime, 413])
    }, 60_000)

    test("a keep-alive connection that got a 413 for an unread body serves the next requests", async () => {
      const origin = await start("{ maxBodySize: 1048576, maxRequestBodySize: 2097152 }")
      const client = `
        import { Agent, request } from "node:http";
        const agent = new Agent({ keepAlive: true, maxSockets: 1 });
        const send = (path, size) => new Promise((resolve) => {
          const req = request({ port: Number(process.argv[1]), host: "127.0.0.1", path, method: "POST", agent, headers: { "content-length": String(size) } }, (res) => {
            res.resume();
            res.on("end", () => resolve(res.statusCode));
          });
          req.on("error", (error) => resolve(error.code ?? String(error)));
          req.end(Buffer.alloc(size, 97));
        });
        const within = (promise) => Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve("HANG"), 5000))]);
        const results = [];
        for (const [path, size] of [["/api/read", 1500000], ["/api/size", 1000], ["/api/size", 1000], ["/api/size", 3145728], ["/api/size", 1000], ["/api/size", 1000]]) results.push(await within(send(path, size)));
        console.log(JSON.stringify(results));
        agent.destroy();
      `
      const child = Bun.spawn(["node", "--input-type=module", "-e", client, new URL(origin).port], {
        stdout: "pipe",
        stderr: "pipe",
      })
      const [out, err] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      const [readRefused, ...rest] = JSON.parse(out) as (number | string)[]
      const refusals = [readRefused, rest[2]]
      const next = [rest[0], rest[1], rest[3], rest[4]]
      expect([
        runtime,
        err,
        refusals.every((result) => result === 413 || result === "EPIPE" || result === "ECONNRESET"),
        next,
      ]).toEqual([runtime, "", true, [200, 200, 200, 200]])
    }, 60_000)

    const upload = async (origin: string, options: Record<string, unknown>) => {
      const child = Bun.spawn(
        [
          "node",
          "--input-type=module",
          "-e",
          uploadClient,
          JSON.stringify({ port: Number(new URL(origin).port), ...options }),
        ],
        { stdout: "pipe", stderr: "pipe" },
      )
      const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
      if (err) throw new Error(err)
      return JSON.parse(out) as { statuses: number[]; whole: boolean; error: string | null; sent: number; ms: number }
    }

    test("a client that sends its whole body before it reads gets the 413 and a clean end, not a reset", async () => {
      const capped = await start("{ maxRequestBodySize: 1048576 }")
      const limited = await start("{ maxBodySize: 1048576 }")
      for (const [origin, path] of [
        [capped, "/api/size"],
        [limited, "/api/read"],
      ] as const)
        for (const how of ["length", "chunked"] as const) {
          const { statuses, whole, error } = await upload(origin, { path, how, size: three.length })
          expect([runtime, path, how, statuses, whole, error]).toEqual([runtime, path, how, [413], true, null])
        }
    }, 60_000)

    test("a client still sending a body the handler left gets the 200 and a clean end", async () => {
      const origin = await start("{}")
      for (const path of ["/api/cancel", "/api/ignore", "/api/late"])
        for (const how of ["length", "chunked"] as const) {
          const { statuses, whole, error } = await upload(origin, { path, how, size: three.length })
          expect([runtime, path, how, statuses, whole, error]).toEqual([runtime, path, how, [200], true, null])
        }
    }, 60_000)

    test("the next request on a keep-alive connection is answered after a body the handler left", async () => {
      const origin = await start("{}")
      const client = `
        import { Agent, request } from "node:http";
        const agent = new Agent({ keepAlive: true, maxSockets: 1 });
        const send = (path, size) => new Promise((resolve) => {
          const req = request({ port: Number(process.argv[1]), host: "127.0.0.1", path, method: "POST", agent, headers: { "content-length": String(size) }, timeout: 5000 }, (res) => {
            res.resume();
            res.on("end", () => resolve([res.statusCode, req.reusedSocket]));
          });
          req.on("timeout", () => req.destroy(new Error("HANG")));
          req.on("error", (error) => resolve(error.code ?? error.message));
          req.end(Buffer.alloc(size, 97));
        });
        const results = [];
        for (const [path, size] of ["/api/cancel", "/api/ignore", "/api/late"].flatMap((path) => [[path, 1000], ["/api/size", 1000], [path, 3145728], ["/api/size", 1000]])) results.push(await send(path, size));
        console.log(JSON.stringify(results));
        agent.destroy();
      `
      const child = Bun.spawn(["node", "--input-type=module", "-e", client, new URL(origin).port], {
        stdout: "pipe",
        stderr: "pipe",
      })
      const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
      expect([runtime, err]).toEqual([runtime, ""])
      expect([runtime, JSON.parse(out)]).toEqual([runtime, Array.from({ length: 12 }, (_, index) => [200, index > 0])])
    }, 60_000)

    if (runtime === "node") {
      test("an upload that goes on after its answer is read up to a bound and cut off after 10 s", async () => {
        const origin = await start("{ maxRequestBodySize: 1048576 }")
        const runs = [
          { path: "/api/size", how: "length", status: 413 },
          { path: "/api/size", how: "chunked", status: 413 },
          { path: "/api/ignore", how: "chunked", status: 200 },
        ]
        await Promise.all(
          runs.map(async ({ path, how, status }) => {
            const size = 256 * 1048576
            const { statuses, whole, sent, ms } = await upload(origin, { path, how, size, readAfter: 2 * 1048576 })
            expect([path, how, statuses, whole]).toEqual([path, how, [status], true])
            expect(sent).toBeLessThan(64 * 1048576)
            expect(ms).toBeGreaterThan(9_000)
            expect(ms).toBeLessThan(20_000)
          }),
        )
      }, 60_000)

      test("a request sent behind a refused body does not run", async () => {
        const origin = await start("{ maxRequestBodySize: 1048576 }")
        const { statuses } = await upload(origin, {
          path: "/api/size",
          how: "length",
          size: three.length,
          behind: "POST /api/mark HTTP/1.1\r\nhost: localhost\r\ncontent-length: 0\r\n\r\n",
        })
        expect(statuses).toEqual([413])
        const mark = await fetch(`${origin}/api/mark`, { method: "POST" })
        expect(await mark.json()).toEqual({ marks: 1 })
      }, 60_000)
    }
  })
}

for (const runtime of ["bun", "node"] as const) {
  test(`${runtime}: an unchanged file answers 304 to the first build's strong ETag after a rebuild and a restart`, async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": files["app/pages/index.ts"],
        "app/pages/about.ts": files["app/pages/about.ts"],
        "public/robots.txt": "User-agent: *\n",
        "public/big.txt": "compress me ".repeat(200),
      },
      config(runtime),
    )
    const output = join(app.root, ".output/public")
    const buildOnce = async () => build(await createContext({ rootDir: app.root }))
    const entryOf = async () =>
      (JSON.parse(await Bun.file(join(app.root, ".output/server/manifest.json")).text()) as { entry: string }).entry
    try {
      await buildOnce()
      const entry = await entryOf()
      const first = await serveOutput(app.root, runtime)
      const tags: Record<string, string> = {}
      try {
        for (const path of ["/robots.txt", entry, "/big.txt", "/about"]) {
          const response = await fetch(`${first.origin}${path}`, { headers: { "accept-encoding": "identity" } })
          tags[path] = response.headers.get("etag")!
          expect([path, /^"[0-9a-f]+-[0-9a-f]{16}"$/.test(tags[path])]).toEqual([path, true])
        }
        const brotli = await fetch(`${first.origin}/big.txt`, {
          headers: { "accept-encoding": "br" },
          decompress: false,
        })
        tags["br /big.txt"] = brotli.headers.get("etag")!
        expect(tags["br /big.txt"]).toBe(`${tags["/big.txt"].slice(0, -1)}-br"`)
      } finally {
        await first.stop()
      }
      const before = (await stat(join(output, "robots.txt"))).mtimeMs
      await Bun.sleep(20)
      await utimes(join(app.root, "public/robots.txt"), new Date(), new Date())
      await buildOnce()
      expect((await stat(join(output, "robots.txt"))).mtimeMs).toBeGreaterThan(before)
      expect(await entryOf()).toBe(entry)
      const second = await serveOutput(app.root, runtime)
      try {
        for (const [path, tag] of Object.entries(tags)) {
          const [encoding, file] = path.startsWith("br ") ? ["br", path.slice(3)] : ["identity", path]
          const response = await fetch(`${second.origin}${file}`, {
            headers: { "if-none-match": tag, "accept-encoding": encoding },
            decompress: false,
          })
          expect([path, response.status, response.headers.get("etag")]).toEqual([path, 304, tag])
        }
      } finally {
        await second.stop()
      }
    } finally {
      await app.cleanup()
    }
  }, 60000)
}

test("an event stream quiet for 14 s, longer than Bun's idle timeout, delivers both frames under bun and node", async () => {
  expect(await Promise.all([quiet.bun, quiet.node])).toEqual([
    "data: first\n\ndata: second\n\n",
    "data: first\n\ndata: second\n\n",
  ])
}, 25000)

test.skipIf(process.platform === "win32")(
  "SIGTERM drains under bun and node: in-flight answers, new connections are refused, close runs, exit 0 with an event stream open (skipped on Windows: SIGTERM ends a process with no handler run)",
  async () => {
    await Promise.all(
      running.map(async ({ runtime, app }) => {
        const served = await serveOutput(app!.root, runtime)
        expect(served.output()).toBe("")
        const stream = (await fetch(`${served.origin}/api/quiet`)).body!.getReader()
        await stream.read()
        let answered = false
        const slow = fetch(`${served.origin}/api/slow`).finally(() => (answered = true))
        await Bun.sleep(100)
        served.kill("SIGTERM")
        const port = Number(new URL(served.origin).port)
        let refused = false
        while (!refused && !answered) {
          await Bun.sleep(20)
          refused = await Bun.connect({ hostname: "127.0.0.1", port, socket: { data() {} } }).then(
            (socket) => (socket.end(), false),
            () => !answered,
          )
        }
        const response = await slow
        expect([runtime, response.status, await response.json()]).toEqual([runtime, 200, { slow: true }])
        expect(await served.exited).toBe(0)
        expect(refused).toBe(true)
        expect(await Bun.file(join(app!.root, "closed.txt")).text()).toBe("closed")
        await stream.cancel().catch(() => {})
      }),
    )
  },
  20000,
)

test.skipIf(process.platform === "win32")(
  "SIGTERM with only a keep-alive request in flight exits once it is answered, not after the 10 s bound (skipped on Windows: SIGTERM ends a process with no handler run)",
  async () => {
    await Promise.all(
      running.map(async ({ runtime, app }) => {
        const served = await serveOutput(app!.root, runtime)
        await (await fetch(`${served.origin}/api/ip`)).arrayBuffer()
        const slow = fetch(`${served.origin}/api/slow`)
        await Bun.sleep(100)
        const start = performance.now()
        served.kill("SIGTERM")
        expect([runtime, (await slow).status]).toEqual([runtime, 200])
        expect(await served.exited).toBe(0)
        // real clock: exiting once the request is answered, not at the drain timeout (10 s), is the behaviour under test; the request takes 0.3 s
        expect(performance.now() - start, runtime).toBeLessThan(5000)
      }),
    )
  },
  20000,
)

test.skipIf(process.platform === "win32")(
  "the health endpoint answers 200 before SIGTERM and 503 draining while a request is in flight, under bun and node (skipped on Windows: SIGTERM ends a process with no handler run)",
  async () => {
    await Promise.all(
      running.map(async ({ runtime, app }) => {
        const served = await serveOutput(app!.root, runtime)
        const health = await fetch(`${served.origin}/_hamur/health`)
        expect([runtime, health.status, health.headers.get("cache-control"), await health.json()]).toEqual([
          runtime,
          200,
          "no-store",
          { status: "ok" },
        ])
        const port = Number(new URL(served.origin).port)
        let raw = ""
        let finished!: () => void
        const closed = new Promise<void>((resolve) => (finished = resolve))
        const socket = await Bun.connect({
          hostname: "127.0.0.1",
          port,
          socket: {
            data: (_socket, chunk) => void (raw += new TextDecoder().decode(chunk)),
            close: () => finished(),
            error: () => finished(),
          },
        })
        socket.write(`GET /_hamur/health HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n`)
        const slow = fetch(`${served.origin}/api/slow`)
        await Bun.sleep(100)
        served.kill("SIGTERM")
        await Bun.sleep(50)
        socket.write("\r\n")
        const response = await slow
        expect([runtime, response.status]).toEqual([runtime, 200])
        await closed
        expect([runtime, raw.split("\r\n")[0], raw.slice(raw.indexOf("\r\n\r\n") + 4)]).toEqual([
          runtime,
          "HTTP/1.1 503 Service Unavailable",
          JSON.stringify({ status: "draining" }),
        ])
        expect(await served.exited).toBe(0)
      }),
    )
  },
  20000,
)

const logFiles = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "server/utils/records.ts": `export const records = [];`,
  "plugin sink": `import { writeFileSync } from "node:fs";
import { records } from "../utils/records.ts";
export default (server) => {
  server.addLogSink({ write: (record) => void records.push({ level: record.level, msg: record.msg, reqId: record.bindings.reqId ?? null }), flush: async () => writeFileSync("flushed.txt", String(records.length)) });
};`,
  "/api/log": `export default (event) => { event.log.info("route info", { n: 1 }); event.log.warn("route warn"); return "ok"; };`,
  "/api/records": `import { records } from "../utils/records.ts";
export default () => records;`,
}

for (const runtime of ["bun", "node"] as const) {
  test.skipIf(process.platform === "win32")(
    `${runtime}: JSON log lines go to stdout below warn and stderr from warn, HAMUR_LOG_LEVEL drops info, a plugin sink gets every record and flushes at drain (skipped on Windows: SIGTERM ends a process with no handler run)`,
    async () => {
      const app = await createApp(
        logFiles,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(runtime)} }));`,
      )
      const start = async (env: Record<string, string>) => {
        const port = freePort()
        const child = track(
          Bun.spawn([runtime, join(app.root, ".output/server/index.mjs")], {
            cwd: app.root,
            env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", ...env },
            stdout: "pipe",
            stderr: "pipe",
          }),
        )
        const out = new Response(child.stdout).text()
        const err = new Response(child.stderr).text()
        const origin = `http://127.0.0.1:${port}`
        for (
          let i = 0;
          i < 400 &&
          !(await fetch(`${origin}/api/records`).then(
            () => true,
            () => false,
          ));
          i++
        )
          await Bun.sleep(25)
        return { origin, child, out, err }
      }
      const lines = (text: string) =>
        text
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line) as Record<string, unknown>)
      try {
        await build(await createContext({ rootDir: app.root }))
        const json = await start({ HAMUR_LOG_FORMAT: "json" })
        const answer = await fetch(`${json.origin}/api/log`)
        const reqId = answer.headers.get("x-request-id")
        expect(await answer.text()).toBe("ok")
        const records = (await (await fetch(`${json.origin}/api/records`)).json()) as unknown[]
        expect(records).toEqual([
          { level: "info", msg: "route info", reqId },
          { level: "warn", msg: "route warn", reqId },
        ])
        json.child.kill("SIGTERM")
        expect(await json.child.exited).toBe(0)
        expect(await Bun.file(join(app.root, "flushed.txt")).text()).toBe("2")
        expect(lines(await json.out)).toEqual([
          { time: expect.any(String), level: "info", msg: "route info", reqId, n: 1 },
        ])
        expect(lines(await json.err)).toEqual([{ time: expect.any(String), level: "warn", msg: "route warn", reqId }])

        const warn = await start({ HAMUR_LOG_FORMAT: "json", HAMUR_LOG_LEVEL: "warn" })
        await (await fetch(`${warn.origin}/api/log`)).text()
        warn.child.kill("SIGTERM")
        await warn.child.exited
        expect(await warn.out).toBe("")
        expect(lines(await warn.err).map((line) => line.msg)).toEqual(["route warn"])
      } finally {
        await app.cleanup()
      }
    },
    60_000,
  )
}

for (const runtime of ["bun", "node"] as const) {
  test(`useRuntimeConfig() without an event at the module scope of a server route and in a plugin holds env("API_SECRET") read at start, and HAMUR_<KEY> changes nothing, on ${runtime}`, async () => {
    const app = await createApp(
      {
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ API_SECRET: {} });\n`,
        "server/utils/config.ts": `import { useRuntimeConfig } from "hamur/server";
export const atLoad = useRuntimeConfig();`,
        "plugin config": `import { useRuntimeConfig } from "hamur/server";
export default (server) => { globalThis.__pluginConfig = { same: server.runtimeConfig === useRuntimeConfig(), frozen: Object.isFrozen(server.runtimeConfig) }; };`,
        "/api/config": `import { useRuntimeConfig } from "hamur/server";
import { atLoad } from "../utils/config.ts";

export default () => ({ atLoad, same: atLoad === useRuntimeConfig(), plugin: globalThis.__pluginConfig });`,
      },
      `import { env } from "hamur";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(runtime)}, runtimeConfig: { apiSecret: env("API_SECRET"), apiToken: "base", public: { site: "s" } } }));`,
    )
    let served: ServedOutput | undefined
    try {
      process.env.API_SECRET = "at-build"
      await build(await createContext({ rootDir: app.root })).finally(() => delete process.env.API_SECRET)
      served = await serveOutput(app.root, runtime, {
        API_SECRET: "from-env",
        HAMUR_API_TOKEN: "ignored",
        HAMUR_PUBLIC_SITE: "ignored",
      })
      expect(await (await fetch(`${served.origin}/api/config`)).json()).toEqual({
        atLoad: { apiSecret: "from-env", apiToken: "base", public: { site: "s" } },
        same: true,
        plugin: { same: true, frozen: true },
      })
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  }, 60_000)
}

const metricsFiles = {
  "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
  "/api/hello": `import { useMetrics } from "hamur/server";
export default () => { useMetrics().counter("app.hello").add(1, { tier: "free" }); return { hello: "world" }; };`,
}

for (const runtime of ["bun", "node"] as const) {
  test(`${runtime}: the Prometheus endpoint counts requests by method, route and status behind a bearer token, under app.baseURL`, async () => {
    const built = async (metrics: string, app = "") => {
      const created = await createApp(
        metricsFiles,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(runtime)}, ${app}server: { metrics: ${metrics} } }));`,
      )
      await build(await createContext({ rootDir: created.root }))
      return created
    }
    const start = async (root: string, probe: string, env: Record<string, string> = {}) => {
      const port = freePort()
      const child = track(
        Bun.spawn([runtime, join(root, ".output/server/index.mjs")], {
          cwd: root,
          env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", HAMUR_LOG_FORMAT: "json", ...env },
          stdout: "pipe",
          stderr: "pipe",
        }),
      )
      const err = new Response(child.stderr).text()
      void new Response(child.stdout).text()
      const origin = `http://127.0.0.1:${port}`
      for (
        let i = 0;
        i < 400 &&
        !(await fetch(`${origin}${probe}`).then(
          () => true,
          () => false,
        ));
        i++
      )
        await Bun.sleep(25)
      const stop = async () => {
        child.kill("SIGTERM")
        await child.exited
        return err
      }
      return { origin, stop }
    }
    const apps: FakeApp[] = []
    try {
      const guarded = await built(`{ prometheus: { token: "t" } }`)
      apps.push(guarded)
      const server = await start(guarded.root, "/_hamur/metrics")
      for (let i = 0; i < 3; i++) expect((await fetch(`${server.origin}/api/hello`)).status).toBe(200)
      expect((await fetch(`${server.origin}/api/missing`)).status).toBe(404)
      const scrape = (init?: RequestInit) => fetch(`${server.origin}/_hamur/metrics`, init)
      expect((await scrape()).status).toBe(401)
      expect((await scrape({ headers: { authorization: "Bearer wrong" } })).status).toBe(401)
      const post = await scrape({ method: "POST", headers: { authorization: "Bearer t" } })
      expect([post.status, post.headers.get("allow")]).toEqual([405, "GET, HEAD"])
      const ok = await scrape({ headers: { authorization: "Bearer t" } })
      expect([ok.status, ok.headers.get("content-type")]).toEqual([200, "text/plain; version=0.0.4; charset=utf-8"])
      const text = await ok.text()
      expect(text).toContain(
        'http_server_request_duration_seconds_count{http_request_method="GET",http_route="/api/hello",http_response_status_code="200"} 3\n',
      )
      expect(text).toContain(
        'http_server_request_duration_seconds_count{http_request_method="GET",http_response_status_code="404"} 1\n',
      )
      expect(text).toContain('app_hello_total{tier="free"} 3\n')
      expect(text).toContain("http_server_active_requests 0\n")
      const counts = [...text.matchAll(/^http_server_request_duration_seconds_count\{.*\} (\d+)$/gm)].map((match) =>
        Number(match[1]),
      )
      expect(counts.reduce((sum, n) => sum + n, 0)).toBe(4)
      expect(text).not.toContain("_hamur/metrics")
      await server.stop()

      const open = await built(`{ prometheus: { token: false } }`, `app: { baseURL: "/base/" }, `)
      apps.push(open)
      const publicServer = await start(open.root, "/base/_hamur/metrics")
      await fetch(`${publicServer.origin}/base/api/hello`)
      const free = await fetch(`${publicServer.origin}/base/_hamur/metrics`)
      expect(free.status).toBe(200)
      expect(await free.text()).toContain(
        'http_server_request_duration_seconds_count{http_request_method="GET",http_route="/api/hello",http_response_status_code="200"} 1\n',
      )
      expect((await fetch(`${publicServer.origin}/_hamur/metrics`)).status).toBe(404)
      await publicServer.stop()

      const tokenless = await built(`{ prometheus: true }`)
      apps.push(tokenless)
      const missing = await start(tokenless.root, "/_hamur/metrics")
      expect((await fetch(`${missing.origin}/_hamur/metrics`, { headers: { authorization: "Bearer t" } })).status).toBe(
        404,
      )
      const warnings = (await missing.stop())
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { level: string; msg: string })
        .filter((line) => line.level === "warn")
      expect(warnings.map((line) => line.msg)).toEqual([
        diagnostic(
          "HAMUR_W2040",
          "metrics: the Prometheus endpoint /_hamur/metrics answers 404 until it has a token; set server.metrics.prometheus.token or HAMUR_METRICS_TOKEN, or token: false to make it public",
        ),
      ])
      const fromEnv = await start(tokenless.root, "/_hamur/metrics", { HAMUR_METRICS_TOKEN: "e" })
      expect((await fetch(`${fromEnv.origin}/_hamur/metrics`, { headers: { authorization: "Bearer e" } })).status).toBe(
        200,
      )
      expect(await fromEnv.stop()).toBe("")
    } finally {
      await Promise.all(apps.map((created) => created.cleanup()))
    }
  }, 90_000)
}

describe("the prerender crawl reads public/ files from disk before the asset table exists", () => {
  test("a prerender route that is a public/ file builds, and the file is served by its table entry", async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "public/open.txt": "open file",
        "public/page.html": "<p>a file</p>",
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", prerender: { routes: ["/open.txt", "/page.html"] } }));`,
    )
    let served: ServedOutput | undefined
    try {
      await build(await createContext({ rootDir: app.root }))
      expect(await Bun.file(join(app.root, ".output/public/open.txt")).text()).toBe("open file")
      served = await serveOutput(app.root, "bun")
      expect(await (await fetch(`${served.origin}/open.txt`)).text()).toBe("open file")
    } finally {
      await served?.stop()
      await app.cleanup()
    }
  })
})

for (const runtime of ["bun", "node"] as const) {
  describe(`readMultipart with onFile on the ${runtime} preset run by ${runtime}`, () => {
    let app: FakeApp
    let served: ServedOutput
    const boundary = "hamurUploadBoundary"
    const encoder = new TextEncoder()
    const head = (name: string, filename?: string) =>
      `--${boundary}\r\nContent-Disposition: form-data; name="${name}"${filename ? `; filename="${filename}"` : ""}\r\n\r\n`
    const upload = (parts: (string | { bytes: number })[]) => {
      const chunk = new Uint8Array(65536).fill(97)
      let index = 0
      let left = 0
      return new ReadableStream<Uint8Array>({
        pull(controller) {
          if (left > 0) {
            const size = Math.min(left, chunk.length)
            left -= size
            controller.enqueue(size === chunk.length ? chunk : chunk.subarray(0, size))
            return
          }
          const part = parts[index++]
          if (part === undefined) return controller.close()
          if (typeof part === "string") controller.enqueue(encoder.encode(part))
          else left = part.bytes
        },
      })
    }
    const send = (parts: (string | { bytes: number })[]) =>
      fetch(`${served.origin}/api/upload`, {
        method: "POST",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
        body: upload(parts),
        duplex: "half",
      } as RequestInit)

    afterAll(async () => {
      served?.kill("SIGKILL")
      await served?.exited
      await app?.cleanup()
    })

    test("a 200 MB upload written to a temp file grows the process RSS by less than 100 MB; two fields and a file arrive in order", async () => {
      app = await createApp(
        uploadFiles,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(runtime)}, server: { maxBodySize: 400 * 1048576, maxRequestBodySize: 400 * 1048576 } }));`,
      )
      await build(await createContext({ rootDir: app.root }))
      served = await serveOutput(app.root, runtime)
      const size = 200 * 1048576
      const big = await send([
        head("title") + "one\r\n",
        head("file", "big.bin"),
        { bytes: size },
        `\r\n${head("note")}two\r\n--${boundary}--\r\n`,
      ])
      const result = (await big.json()) as { grew: number; written: number; entries: string[][] }
      expect([runtime, big.status, result.written, result.entries]).toEqual([
        runtime,
        200,
        size,
        [
          ["title", "one"],
          ["file", "file:big.bin"],
          ["note", "two"],
        ],
      ])
      expect([runtime, result.grew < 100 * 1048576]).toEqual([runtime, true])
    }, 120_000)
  })
}

describe("hashed assets as Bun.serve routes", () => {
  const assetFiles = {
    "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
    "app/pages/about.ts": `export default () => "<h1>about</h1>";`,
    "plugin seen": `export default (server) => {
  const seen = globalThis.__seen ??= {};
  server.hooks.hook("request", (event) => { const path = new URL(event.request.url).pathname; seen[path] = (seen[path] ?? 0) + 1; });
};`,
    "/api/seen": `export default () => globalThis.__seen ?? {};`,
  }
  const variants = {
    routed: "",
    handler: `staticRoutesMax: 0`,
    capped: `staticRoutesMax: 10`,
    ruled: ``,
  } as const
  const apps: Record<string, { app: FakeApp; served: ServedOutput; manifest: Manifest }> = {}

  beforeAll(async () => {
    await Promise.all(
      Object.entries(variants).map(async ([name, server]) => {
        const rules = name === "ruled" ? `routeRules: { "/_hamur/**": { headers: { "x-asset-rule": "on" } } },` : ""
        const app = await createApp(
          assetFiles,
          `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", ${rules} server: { ${server} } }));`,
        )
        await build(await createContext({ rootDir: app.root }))
        const manifest = JSON.parse(await readFile(join(app.root, ".output/server/manifest.json"), "utf8")) as Manifest
        apps[name] = { app, served: await serveOutput(app.root, "bun"), manifest }
      }),
    )
  }, 180_000)

  afterAll(async () => {
    for (const { app, served } of Object.values(apps)) {
      await served.stop()
      await app.cleanup()
    }
  })

  const answer = async (name: string, path: string, init: RequestInit = {}) => {
    const response = await fetch(`${apps[name]!.served.origin}${path}`, init)
    const headers = [...response.headers].filter(([key]) => key !== "date").toSorted(([a], [b]) => a.localeCompare(b))
    return { status: response.status, headers, body: new Uint8Array(await response.arrayBuffer()) }
  }
  const withoutFraming = (answered: Awaited<ReturnType<typeof answer>>) => ({
    ...answered,
    headers: answered.headers.filter(([key]) => key !== "content-length" && key !== "transfer-encoding"),
  })
  const seen = async (name: string) =>
    (await (await fetch(`${apps[name]!.served.origin}/api/seen`)).json()) as Record<string, number>
  const shared = (name: string) => sharedClientFiles(apps[name]!.manifest, "_hamur/").map((file) => `/${file}`)
  const entry = (name: string) => apps[name]!.manifest.entry
  const routeChunk = (name: string) =>
    Object.values(apps[name]!.manifest.routes)
      .flatMap((record) => record.js)
      .find((url) => !shared(name).includes(url))!

  test("the client entry is a shared file and a route chunk is not", () => {
    expect(shared("routed")[0]).toBe(entry("routed"))
    expect(routeChunk("routed")).toMatch(/^\/_hamur\/.+\.js$/)
  })

  test("a registered file and a route chunk answer with the status, headers and body of the handler's answer", async () => {
    for (const path of [entry("routed"), routeChunk("routed")]) {
      const routed = await answer("routed", path)
      const handled = await answer("handler", path)
      expect([path, routed.status]).toEqual([path, 200])
      expect(withoutFraming(routed)).toEqual(withoutFraming(handled))
      expect(Object.fromEntries(routed.headers)).toMatchObject({
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      })
    }
  })

  test("the routed server answers the shared file without the handler and the route chunk with it", async () => {
    expect((await seen("routed"))[entry("routed")]).toBeUndefined()
    expect((await seen("routed"))[routeChunk("routed")]).toBeGreaterThan(0)
    expect((await seen("handler"))[entry("routed")]).toBeGreaterThan(0)
  })

  test("HEAD matches the handler's HEAD", async () => {
    for (const path of [entry("routed"), routeChunk("routed")]) {
      const routed = await answer("routed", path, { method: "HEAD" })
      const handled = await answer("handler", path, { method: "HEAD" })
      expect([path, routed.status, routed.body.length]).toEqual([path, 200, 0])
      expect(routed).toEqual(handled)
    }
  })

  test("a 304 answers on If-None-Match, and a stale tag gets the file", async () => {
    for (const path of [entry("routed"), routeChunk("routed")]) {
      const { headers } = await answer("routed", path)
      const etag = Object.fromEntries(headers).etag!
      for (const name of ["routed", "handler"]) {
        const same = await answer(name, path, { headers: { "if-none-match": etag } })
        expect([name, path, same.status, same.body.length, Object.fromEntries(same.headers).etag]).toEqual([
          name,
          path,
          304,
          0,
          etag,
        ])
        const stale = await answer(name, path, { headers: { "if-none-match": '"0-0000000000000000"' } })
        expect([name, path, stale.status]).toEqual([name, path, 200])
      }
    }
  })

  test("a method other than GET and HEAD reaches the handler", async () => {
    const path = entry("routed")
    const routed = await answer("routed", path, { method: "POST", body: "x" })
    const handled = await answer("handler", path, { method: "POST", body: "x" })
    expect(routed.status).toBe(handled.status)
    expect((await seen("routed"))[path]).toBeGreaterThan(0)
  })

  test("a headers rule on /_hamur/** still applies, because the file stays on the handler", async () => {
    const path = entry("ruled")
    const ruled = await answer("ruled", path)
    expect(ruled.status).toBe(200)
    expect(Object.fromEntries(ruled.headers)["x-asset-rule"]).toBe("on")
    expect((await seen("ruled"))[path]).toBeGreaterThan(0)
  })

  test("server.staticRoutesMax caps the bytes registered: a file above it stays on the handler", async () => {
    const path = entry("capped")
    const capped = await answer("capped", path)
    expect(capped.status).toBe(200)
    expect(capped.body.length).toBeGreaterThan(10)
    expect((await seen("capped"))[path]).toBeGreaterThan(0)
  })
})
