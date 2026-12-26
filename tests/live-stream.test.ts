import { afterEach, expect, test } from "bun:test"
import { connect } from "node:net"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, type FakeApp } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FILES = {
  "server/state.ts": `export const state = { gone: false, flooded: 0, listening: false, aborted: false, cancelled: false };\n`,
  "server/ticker.ts": `import { defineHandler } from "hamur/server";
import { state } from "./state.ts";

export const ticker = defineHandler({
  live: true,
  async *handler(_input, { signal }) {
    signal.addEventListener("abort", () => (state.gone = true), { once: true });
    let n = 0;
    while (true) {
      yield n++;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  },
});

export const tickerGone = defineHandler({ handler: () => (state.gone ? "TICKER_GONE" : "TICKER_OPEN") });
`,
  "server/slow.ts": `import { defineHandler } from "hamur/server";
import { state } from "./state.ts";

export const flood = defineHandler({
  live: true,
  async *handler() {
    const chunk = "x".repeat(16_384);
    while (state.flooded < 10_000) {
      state.flooded++;
      yield chunk;
    }
  },
});

export const slow = defineHandler({
  route: "/api/slow",
  method: "GET",
  raw: true,
  handler: async (_input, { event }) => {
    await new Promise<void>((resolve) => {
      event.request.signal.addEventListener("abort", () => {
        state.aborted = true;
        resolve();
      }, { once: true });
      state.listening = true;
    });
    const body = new ReadableStream({
      pull: (controller) => new Promise((resolve) => setTimeout(() => resolve(state.cancelled || controller.enqueue(new TextEncoder().encode("data: tick\\n\\n"))), 100)),
      cancel: () => void (state.cancelled = true),
    });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  },
});

export const slowState = defineHandler({ route: "/api/state", method: "GET", raw: true, handler: () => ({ ...state }) });
`,
  "server/index.ts": `export { ticker, tickerGone } from "./ticker.ts";\nexport { flood, slow, slowState } from "./slow.ts";\n`,
  "app/pages/index.ts": `import { flood, ticker, tickerGone } from "#server";\n\nexport default () => "<p>" + ticker.url + " " + tickerGone.url + " " + flood.url + "</p>";\n`,
}

const apps: FakeApp[] = []
const procs: Bun.Subprocess[] = []
afterEach(async () => {
  for (const proc of procs.splice(0)) {
    await stopProcess(proc)
  }
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

function run(args: string[], root: string): () => string {
  const child = Bun.spawn([process.execPath, CLI, ...args], {
    cwd: root,
    env: cliEnv({ NO_COLOR: "1" }),
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  procs.push(child)
  let log = ""
  for (const stream of [child.stdout, child.stderr])
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    })()
  return () => log
}

async function until<T>(read: () => Promise<T> | T, done: (value: T) => boolean, what: () => string): Promise<T> {
  const deadline = Date.now() + 60_000
  for (;;) {
    const value = await read()
    if (done(value)) return value
    if (Date.now() > deadline) throw new Error(what())
    await Bun.sleep(100)
  }
}

/** Reads the live handler's stream as it is written, leaves it, and asks whether its `ctx.signal` aborted. */
async function readLive(origin: string, log: () => string): Promise<void> {
  const [ticker, gone] = await functionUrls(origin)
  const leave = new AbortController()
  const silent = setTimeout(() => leave.abort(new Error(`no answer to GET ${ticker}\n${log()}`)), 15_000)
  const response = await fetch(`${origin}${ticker}?input=${encodeURIComponent('["$u"]')}`, { signal: leave.signal })
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toStartWith("text/event-stream")
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = ""
  while (!text.includes("data: 2\n")) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  clearTimeout(silent)
  expect(text).toContain("data: 0\n")
  expect(text).toContain("data: 2\n")
  leave.abort()
  await until(
    async () =>
      (await fetch(`${origin}${gone}`, { method: "POST", headers: { "content-type": "application/json" } })).text(),
    (answer) => answer.includes("TICKER_GONE"),
    () => `the live handler's signal did not abort after the client left\n${log()}`,
  )
}

async function functionUrls(origin: string): Promise<string[]> {
  const page = await (await fetch(`${origin}/`, { headers: { accept: "text/html" } })).text()
  const urls = page.match(/\/_hamur\/fn\/\w+/g) ?? []
  expect(urls).toEqual([expect.any(String), expect.any(String), expect.any(String)])
  return urls
}

async function dev(): Promise<{ origin: string; log: () => string }> {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  apps.push(app)
  const log = run(["dev", app.root, "--port", "0"], app.root)
  const origin = (await until(
    () => log().match(/Local: (\S+?)\/?\n/)?.[1],
    (found) => found !== undefined,
    () => `hamur dev did not start:\n${log()}`,
  ))!
  return { origin, log }
}

const state = async (origin: string) =>
  (await (await fetch(`${origin}/api/state`)).json()) as {
    flooded: number
    listening: boolean
    aborted: boolean
    cancelled: boolean
  }

test("hamur dev answers a live handler's event stream as it is written and aborts the handler when the client leaves", async () => {
  const { origin, log } = await dev()
  await readLive(origin, log)
}, 120_000)

test("hamur dev reads a streamed answer only as fast as its client does", async () => {
  const { origin } = await dev()
  const [, , flood] = await functionUrls(origin)
  const { hostname, port } = new URL(origin)
  const socket = connect({ host: hostname, port: Number(port) })
  try {
    await new Promise<void>((connected, failed) => socket.once("connect", connected).once("error", failed))
    socket.pause()
    socket.write(`GET ${flood}?input=${encodeURIComponent('["$u"]')} HTTP/1.1\r\nhost: ${hostname}:${port}\r\n\r\n`)
    await Bun.sleep(3000)
    const { flooded } = await state(origin)
    expect(flooded).toBeGreaterThan(0)
    expect(flooded).toBeLessThan(2000)
  } finally {
    socket.destroy()
  }
}, 120_000)

test("hamur dev cancels the body and aborts the request of a client that left before the status and headers", async () => {
  const { origin, log } = await dev()
  const leave = new AbortController()
  const asked = fetch(`${origin}/api/slow`, { signal: leave.signal }).catch(() => undefined)
  try {
    await until(
      () => state(origin),
      ({ listening }) => listening,
      () => `the slow handler never registered its abort listener\n${log()}`,
    )
  } finally {
    leave.abort()
  }
  await asked
  await until(
    () => state(origin),
    ({ aborted, cancelled }) => aborted && cancelled,
    () => `the handler's body or request was not let go after the client left\n${log()}`,
  )
}, 120_000)

test("hamur preview answers the same live handler's event stream as it is written and aborts the handler when the client leaves", async () => {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const log = run(["preview", app.root, "--port", "0", "--host", "127.0.0.1"], app.root)
  const origin = (await until(
    () => log().match(/➜ Local: (\S+)\//)?.[1],
    (found) => found !== undefined,
    () => `hamur preview did not start:\n${log()}`,
  ))!
  await readLive(origin, log)
}, 120_000)
