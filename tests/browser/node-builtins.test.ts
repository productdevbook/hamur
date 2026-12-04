import { beforeAll, describe, expect, test } from "bun:test"
import { builtinModules } from "node:module"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { CLIENT_NODE_BUILTINS } from "../../packages/hamur/src/build/import-guard.ts"
import { browserDescribe, browserTest, openPage, previewChanged, SERVER_TIMEOUT, TEST_TIMEOUT } from "./runner.ts"

const NAMES = [...new Set(builtinModules.filter((name) => !name.startsWith("_")))].sort()

/** One call per built-in that shows its browser module works; a built-in not listed calls its first exported function with no arguments. */
const CALLS: Record<string, string> = {
  events: `const e = new m.EventEmitter(); let got = ""; e.on("x", (v) => (got = v)); e.emit("x", "ok"); return got;`,
  path: `return m.join("a", "b");`,
  "path/posix": `return m.join("a", "b");`,
  "path/win32": `return m.join("a", "b");`,
  util: `return m.format("%s-%d", "a", 1);`,
  assert: `m.ok(true); return "ok";`,
  "assert/strict": `m.ok(true); return "ok";`,
  buffer: `return m.Buffer.from("ab").toString("hex");`,
  url: `return new m.URL("http://a.test/b").pathname;`,
  querystring: `return JSON.stringify(m.parse("a=1"));`,
  string_decoder: `return new m.StringDecoder("utf8").write(new Uint8Array([104, 105]));`,
  os: `return m.EOL;`,
  punycode: `return m.encode("a");`,
  stream: `return typeof m.Readable;`,
  process: `return typeof m.nextTick;`,
  sys: `return m.format("%s-%d", "a", 1);`,
  fs: `return m.readFileSync("/etc/hostname", "utf8");`,
  "fs/promises": `return String(m.readFile("/etc/hostname", "utf8"));`,
  crypto: `return m.randomBytes(4).length;`,
  zlib: `return m.gzipSync("a").length;`,
  child_process: `return String(m.execSync("echo a"));`,
  net: `return String(m.isIP("127.0.0.1"));`,
  http: `return String(m.STATUS_CODES[200]);`,
  timers: `await new Promise((done) => m.setTimeout(done, 1)); return "ok";`,
}

/** What each name of the guard's list returns from its call; the test fails when Bun breaks one. */
const EXPECTED: Record<string, string> = {
  assert: "ok",
  buffer: "6162",
  events: "ok",
  os: "\n",
  path: "a/b",
  process: "function",
  querystring: '{"a":"1"}',
  sys: "a-1",
  timers: "ok",
  url: "/b",
  util: "a-1",
}

const entry = (name: string) => {
  const call =
    CALLS[name] ??
    `const fn = Object.values(m).find((value) => typeof value === "function" && !/^[A-Z]/.test(value.name)); if (!fn) throw new Error("no function export"); return fn();`
  return `import * as m from "node:${name}";
const run = async () => { ${call} };
try {
  const value = await run();
  window.__probe = { ok: true, value: String(value).slice(0, 80) };
} catch (error) {
  window.__probe = { ok: false, error: String(error && error.message || error).slice(0, 160) };
}
`
}

browserDescribe("node: built-ins in the client", () => {
  test(
    "every built-in builds with target browser; the ones that run in a browser are the working list",
    async () => {
      const root = await mkdtemp(join(tmpdir(), "hamur-node-builtins-"))
      const server = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        async fetch(request) {
          const name = decodeURIComponent(new URL(request.url).pathname.slice(1))
          if (name.endsWith(".js"))
            return new Response(Bun.file(join(root, name)), { headers: { "content-type": "text/javascript" } })
          return new Response(`<!doctype html><script type="module" src="/${encodeURIComponent(name)}.js"></script>`, {
            headers: { "content-type": "text/html" },
          })
        },
      })
      const working: string[] = []
      const values: Record<string, string> = {}
      const failed: Record<string, string> = {}
      try {
        const page = await openPage(`http://127.0.0.1:${server.port}`)
        try {
          for (const name of NAMES) {
            const file = name.replaceAll("/", "__")
            await Bun.write(join(root, `${file}.entry.ts`), entry(name))
            const built = await Bun.build({
              entrypoints: [join(root, `${file}.entry.ts`)],
              outdir: root,
              naming: `${file}.js`,
              target: "browser",
              format: "esm",
            }).catch((error: Error) => ({ success: false as const, logs: [String(error.message)] }))
            if (!built.success) {
              failed[name] = `build: ${built.logs.map(String).join("; ").slice(0, 160)}`
              continue
            }
            await page.gotoScriptFree(`/${file}`)
            const result = await page
              .waitFor(
                () => page.evaluate<{ ok: boolean; value?: string; error?: string } | undefined>("window.__probe"),
                (value) => value !== undefined,
                `the probe of node:${name}`,
                5_000,
              )
              .catch(() => undefined)
            if (result?.ok) {
              working.push(name)
              values[name] = result.value ?? ""
            } else failed[name] = result ? (result.error ?? "") : "no result"
          }
        } finally {
          await page.close()
        }
      } finally {
        server.stop(true)
        await rm(root, { recursive: true, force: true })
      }
      console.log(`probe: browser node built-ins=${JSON.stringify(working.map((name) => `node:${name}`))}`)
      console.log(`probe: browser node built-ins failed=${JSON.stringify(failed)}`)
      expect([...CLIENT_NODE_BUILTINS].sort()).toEqual(
        Object.keys(EXPECTED)
          .map((name) => `node:${name}`)
          .sort(),
      )
      for (const allowed of CLIENT_NODE_BUILTINS) {
        const name = allowed.slice("node:".length)
        expect(working, `${allowed} is on the import guard's list`).toContain(name)
        expect(values[name], `${allowed} call`).toBe(EXPECTED[name]!)
      }
    },
    NAMES.length * 10_000 + 60_000,
  )
})

const PAGE = `import { EventEmitter } from "node:events";
import { useState } from "react";

export default function Page() {
  const [log, setLog] = useState("idle");
  const emit = () => {
    const emitter = new EventEmitter();
    emitter.on("ping", (value: string) => setLog(\`got \${value}\`));
    emitter.emit("ping", "a");
  };
  return (
    <main>
      <h1>Events</h1>
      <button onClick={emit}>Emit</button>
      <p id="log">{log}</p>
    </main>
  );
}
`

browserDescribe("node:events in a react page", () => {
  describe("conformance-react · preview", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    beforeAll(async () => {
      server = await previewChanged("react", "node-events", (root) =>
        Bun.write(join(root, "app/pages/node-events.tsx"), PAGE).then(() => undefined),
      )
    }, SERVER_TIMEOUT)
    const target = {
      label: "react-preview-node-events",
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "node:events builds and its EventEmitter works after hydration",
      target,
      async (page) => {
        await page.goto("/node-events")
        expect(await page.heading()).toBe("Events")
        await page.click("Emit")
        await page.waitFor(
          () => page.evaluate<string>(`document.querySelector("#log").textContent`),
          (text) => text === "got a",
          "the emitted event",
        )
        expect(page.problems()).toEqual([])
      },
      TEST_TIMEOUT,
    )
  })
})
