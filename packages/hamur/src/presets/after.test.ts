import { afterAll, describe, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES: Record<string, string> = {
  "/api/slow": `import { after } from "hamur/server";
export default (event) => {
  const id = event.url.searchParams.get("id");
  after(event, async () => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    (globalThis.__afterDone ??= {})[id] = Date.now();
  });
  return "ok";
};`,
  "/api/now": `import { after } from "hamur/server";
export default (event) => {
  after(event, () => void (globalThis.__afterNow = (globalThis.__afterNow ?? 0) + 1));
  return "ok";
};`,
  "/api/body": `import { after } from "hamur/server";
export default (event) => {
  const params = event.url.searchParams;
  if (params.has("work")) after(event, () => {});
  const text = "abc".repeat(4096);
  switch (params.get("kind")) {
    case "json": return Response.json({ text });
    case "typed": return new Response(text, { headers: { "content-type": "text/plain" } });
    case "proxy": return fetch(new URL("/api/body", event.url), { headers: { "accept-encoding": "identity" } });
    default: return new Response(text);
  }
};`,
  "/api/plain": `export default () => "ok";`,
  "/api/done": `export default (event) => ({ done: globalThis.__afterDone?.[event.url.searchParams.get("id")] ?? null });`,
  "/api/stream": `import { createStream, onDispose } from "hamur/server";
export default (event) => {
  const id = event.url.searchParams.get("id");
  onDispose(event, (...args) => (globalThis.__disposed ??= []).push({ id, args: args.length, reason: args[0] === undefined ? null : "given" }));
  if (id === "own") {
    const body = new ReadableStream({
      start(controller) { controller.enqueue(new TextEncoder().encode("a")); },
    });
    return body;
  }
  return createStream(event, async (s) => {
    for (const chunk of ["a", "b", "c"]) {
      await s.write(chunk);
      await s.sleep(id === "cut" ? 5000 : 20);
    }
  });
};`,
  "/api/disposed": `export default () => ({ disposed: globalThis.__disposed ?? [] });`,
}

/** Runs in the preset's own runtime: the entry's `listen` on a free port, then the after task and the two streams over HTTP. */
const DRIVER = `const entry = await import(process.env.ENTRY);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const listening = await entry.listen({ port: 0, host: "127.0.0.1" });
const origin = listening.url.replace(/\\/$/, "");
const json = async (path) => (await fetch(origin + path)).json();
const out = {};
await (await fetch(origin + "/api/slow?id=warm")).text();
await json("/api/done?id=warm");
const slow = await fetch(origin + "/api/slow?id=main");
out.body = await slow.text();
const framing = (response) => [response.headers.get("content-length"), response.headers.get("transfer-encoding")];
out.framing = framing(slow);
const plain = await fetch(origin + "/api/plain");
await plain.text();
out.plain = framing(plain);
out.early = (await json("/api/done?id=main")).done;
out.bodies = [];
for (const kind of ["json", "typed", "plain", "proxy"]) {
  const read = async (suffix) => {
    const response = await fetch(origin + "/api/body?kind=" + kind + suffix, { headers: { "accept-encoding": "identity" } });
    const text = await response.text();
    if (!text.includes("abc".repeat(4096))) throw new Error("wrong body for " + kind);
    return [...framing(response), response.headers.get("content-type"), text.length];
  };
  out.bodies.push([kind, await read(""), await read("&work")]);
}
out.visible = false;
for (const deadline = performance.now() + 15000; performance.now() < deadline; await sleep(25)) {
  if ((await json("/api/done?id=main")).done !== null) {
    out.visible = true;
    break;
  }
}
out.stream = await (await fetch(origin + "/api/stream?id=full")).text();
for (const id of ["cut", "own"]) {
  const controller = new AbortController();
  const cut = await fetch(origin + "/api/stream?id=" + id, { signal: controller.signal });
  const reader = cut.body.getReader();
  await reader.read();
  if (id === "own") await sleep(100);
  controller.abort();
  await reader.cancel().catch(() => {});
  await sleep(300);
}
out.disposed = (await json("/api/disposed")).disposed;
await listening.close();
console.log(JSON.stringify(out));
process.exit(0);`

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

async function built(preset: string): Promise<string> {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)} }));`,
  )
  apps.push(app)
  const warn = console.warn
  console.warn = () => {}
  try {
    await build(await createContext({ rootDir: app.root }))
  } finally {
    console.warn = warn
  }
  await writeFile(join(app.root, "driver.mjs"), DRIVER)
  return app.root
}

describe("after tasks and onDispose on the built output", () => {
  for (const runtime of ["bun", "node"] as const) {
    test(`${runtime}: a 1 s after task leaves the answer before it is done, and is done afterwards; onDispose runs once at the end and once with the reason on an abort`, async () => {
      const root = await built(runtime)
      const child = track(
        Bun.spawn([runtime, join(root, "driver.mjs")], {
          cwd: root,
          env: { ...process.env, ENTRY: pathToFileURL(join(root, ".output/server/index.mjs")).href },
          stdout: "pipe",
          stderr: "pipe",
        }),
      )
      const [code, stdout, stderr] = await Promise.all([
        child.exited,
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
      ])
      if (code !== 0) throw new Error(`${runtime} driver exited ${code}:\n${stderr}`)
      const out = JSON.parse(stdout.trim().split("\n").at(-1)!) as {
        body: string
        framing: unknown[]
        plain: unknown[]
        bodies: [string, unknown[], unknown[]][]
        early: unknown
        visible: boolean
        stream: string
        disposed: unknown[]
      }
      expect(out.body).toBe("ok")
      expect(out.framing).toEqual(out.plain)
      for (const [kind, plain, work] of out.bodies) expect(work, kind).toEqual(plain)
      expect(out.early).toBeNull()
      expect(out.visible).toBe(true)
      expect(out.stream).toBe("abc")
      expect(out.disposed).toEqual([
        { id: "full", args: 0, reason: null },
        { id: "cut", args: 1, reason: "given" },
        { id: "own", args: 1, reason: "given" },
      ])
    }, 120_000)
  }

  test("cloudflare in process: the after task is held in ctx.waitUntil until it ran", async () => {
    const root = await built("cloudflare")
    const worker = (await import(join(root, ".output/server/index.mjs"))).default as {
      fetch(request: Request, env: unknown, ctx: { waitUntil(promise: Promise<unknown>): void }): Promise<Response>
    }
    const waited: Promise<unknown>[] = []
    const ctx = { waitUntil: (promise: Promise<unknown>) => void waited.push(promise) }
    const global = globalThis as { __afterNow?: number }
    delete global.__afterNow
    const response = await worker.fetch(new Request("http://x/api/now"), {}, ctx)
    const states = waited.map((promise) => {
      const state = { settled: false }
      void promise.then(() => (state.settled = true))
      return state
    })
    expect(global.__afterNow).toBeUndefined()
    expect(states.length).toBeGreaterThan(0)
    expect(await response.text()).toBe("ok")
    while (waited.length) await Promise.all(waited.splice(0))
    expect(global.__afterNow as number | undefined).toBe(1)
    expect(states.every((state) => state.settled)).toBe(true)
  }, 120_000)
})
