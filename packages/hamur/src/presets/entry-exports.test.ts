import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext, type Manifest } from "../build/context.ts"
import { sharedClientFiles } from "./static-routes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 120_000

const FILES: Record<string, string> = {
  "app/pages/index.ts": `export default () => "<h1>home page</h1>";`,
  "app/pages/about.ts": `import { read } from "hamur/app";\nimport { who } from "#server";\nexport const reads = { who: read(who) };\nexport default () => "<h1>about page</h1>";`,
  "app/pages/login.ts": `export default () => "<h1>login</h1>";`,
  "app/pages/moved.ts": `import { read } from "hamur/app";\nimport { moved } from "#server";\nexport const reads = { moved: read(moved) };\nexport default () => "<h1>moved</h1>";`,
  "app/pages/admin.ts": `export default () => "<h1>admin page</h1>";`,
  "app/pages/cached.ts": `export default () => "<h1>cached page</h1>";`,
  "public/open.txt": "open file",
  "GET /api/item": `export default () => ({ item: 1 });`,
  "server/chat.ts": `import { defineHandler } from "hamur/server";\nexport const chat = defineHandler({ route: "/ws", websocket: { message(peer, message) { peer.send(message); } } });\n`,
  "server/pages.ts": `import { redirect } from "hamur/app";\nimport { defineHandler } from "hamur/server";\nexport const who = defineHandler({ method: "GET", handler: (_, { event }) => event.context.who ?? "nobody" });\nexport const moved = defineHandler({ method: "GET", handler: () => redirect("/login") });\n`,
  "server/index.ts": `export { chat } from "./chat.ts";\nexport { moved, who } from "./pages.ts";\n`,
}

const RULES = `{ "/admin": { ipRestriction: { allow: ["127.0.0.1/32"] } }, "/cached": { cache: { maxAge: 60 } } }`

/** What both drivers check of `renderPage`; `out` is printed as the last line. */
const RENDER_CHECKS = `
const about = await entry.renderPage(new Request("http://x/about"), { context: { who: "from-context" } });
out.about = { status: about.status, text: about.html.includes("about page"), html: about.headers.get("content-type"), data: JSON.stringify(about.payload.reads).includes('"who":"from-context"'), redirect: about.redirect ?? null };
const moved = await entry.renderPage(new Request("http://x/moved"));
out.moved = { status: moved.status, html: moved.html, redirect: moved.redirect, payload: moved.payload ?? null };
const missing = await entry.renderPage(new Request("http://x/nowhere"));
out.missing = { status: missing.status, html: missing.html.length > 0 };
const refused = await entry.renderPage(new Request("http://x/admin"));
const allowed = await entry.renderPage(new Request("http://x/admin"), { address: "127.0.0.1" });
out.admin = { refused: refused.status, allowed: allowed.status, text: allowed.html.includes("admin page") };
const cached = await entry.renderPage(new Request("http://x/cached"));
out.cached = { status: cached.status, shared: [...cached.headers].some(([name, value]) => /s-maxage/i.test(value) || /cdn-cache-control/i.test(name)) };
`

/** Runs on bun: the entry's `fetch` mounted in a `Bun.serve` of the script, `renderPage`, then `listen({ port: 0 })` and its `close()`. */
const BUN_DRIVER = `const entry = await import(process.env.ENTRY);
const out = {};
const mounted = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: entry.fetch });
const home = await fetch(new URL("/", mounted.url), { headers: { accept: "text/html" } });
out.mounted = { status: home.status, text: (await home.text()).includes("home page") };
const admin = await fetch(new URL("/admin", mounted.url), { headers: { accept: "text/html" } });
out.mountedAdmin = { status: admin.status, text: (await admin.text()).includes("admin page") };
await mounted.stop(true);
${RENDER_CHECKS}
const serve = Bun.serve;
Bun.serve = (options) => ((out.routes = Object.keys(options.routes ?? {})), serve(options));
const listening = await entry.listen({ port: 0, host: "127.0.0.1" });
Bun.serve = serve;
const answer = await fetch(listening.url, { headers: { accept: "text/html" } });
out.listened = { url: /^http:\\/\\/127\\.0\\.0\\.1:\\d+\\/$/.test(listening.url), status: answer.status, text: (await answer.text()).includes("home page") };
await listening.close();
out.closed = await fetch(listening.url).then(() => "answered", () => "refused");
console.log(JSON.stringify(out));
process.exit(0);
`

/** Runs on node with `PORT` set: the port is closed after the import, open after `listen()`, closed again after `close()`. */
const NODE_DRIVER = `import { connect } from "node:net";
const port = Number(process.env.PORT);
const open = () => new Promise((resolve) => {
  const socket = connect(port, "127.0.0.1");
  socket.once("connect", () => (socket.destroy(), resolve(true)));
  socket.once("error", () => resolve(false));
});
const entry = await import(process.env.ENTRY);
const out = {};
out.openAfterImport = await open();
const home = await entry.fetch(new Request("http://x/", { headers: { accept: "text/html" } }));
out.fetched = { status: home.status, text: (await home.text()).includes("home page") };
${RENDER_CHECKS}
const listening = await entry.listen({ host: "127.0.0.1" });
out.url = listening.url === "http://127.0.0.1:" + port + "/";
out.openAfterListen = await open();
const answer = await fetch(listening.url, { headers: { accept: "text/html" } });
out.listened = { status: answer.status, text: (await answer.text()).includes("home page") };
out.second = await entry.listen({ host: "127.0.0.1" }).then(() => "listened", (error) => error.code);
await listening.close();
out.openAfterClose = await open();
console.log(JSON.stringify(out));
process.exit(0);
`

const RENDERED = {
  about: { status: 200, text: true, html: "text/html; charset=utf-8", data: true, redirect: null },
  moved: { status: 302, html: "", redirect: "/login", payload: null },
  missing: { status: 404, html: true },
  admin: { refused: 403, allowed: 200, text: true },
  cached: { status: 200, shared: false },
}

async function built(preset: "bun" | "node", driver: string): Promise<FakeApp> {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: ${RULES} }));`,
  )
  await build(await createContext({ rootDir: app.root }))
  await writeFile(join(app.root, "driver.mjs"), driver)
  return app
}

async function drive(app: FakeApp, runtime: "bun" | "node", env: Record<string, string> = {}): Promise<unknown> {
  const child = track(
    Bun.spawn([runtime, join(app.root, "driver.mjs")], {
      cwd: app.root,
      env: { ...process.env, ENTRY: pathToFileURL(join(app.root, ".output/server/index.mjs")).href, ...env },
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
  return JSON.parse(stdout.trim().split("\n").at(-1)!)
}

describe("fetch, listen and renderPage of the built entry", () => {
  const apps: FakeApp[] = []
  let bunApp: FakeApp
  let nodeApp: FakeApp
  beforeAll(async () => {
    apps.push((bunApp = await built("bun", BUN_DRIVER)), (nodeApp = await built("node", NODE_DRIVER)))
  }, LOAD_TIMEOUT)
  afterAll(async () => {
    for (const app of apps) await app.cleanup()
  })

  test(
    "bun: fetch mounted in Bun.serve answers GET /, renderPage renders and redirects, listen({ port: 0 }) registers the shared client files alone and answers until close()",
    async () => {
      const manifest = (await Bun.file(join(bunApp.root, ".output/server/manifest.json")).json()) as Manifest
      const shared = sharedClientFiles(manifest, "_hamur/").map((file) => `/${file}`)
      expect(shared.length).toBeGreaterThan(0)
      expect(await drive(bunApp, "bun")).toEqual({
        routes: shared,
        mounted: { status: 200, text: true },
        mountedAdmin: { status: 200, text: true },
        ...RENDERED,
        listened: { url: true, status: 200, text: true },
        closed: "refused",
      })
    },
    LOAD_TIMEOUT,
  )

  test(
    "node: importing the entry opens no port; listen() opens PORT, a second listen() on it rejects, close() shuts it; fetch and renderPage answer",
    async () => {
      expect(await drive(nodeApp, "node", { PORT: String(freePort()) })).toEqual({
        openAfterImport: false,
        fetched: { status: 200, text: true },
        ...RENDERED,
        url: true,
        openAfterListen: true,
        listened: { status: 200, text: true },
        second: "EADDRINUSE",
        openAfterClose: false,
      })
    },
    LOAD_TIMEOUT,
  )

  test(
    "node: a Node below the minimum ends the server with one line, as the main module and in listen()",
    async () => {
      const older = `--import=data:text/javascript,${encodeURIComponent('Object.defineProperty(process, "versions", { value: { ...process.versions, node: "24.24.0" } })')}`
      const entry = join(nodeApp.root, ".output/server/index.mjs")
      const listen = `await (await import(${JSON.stringify(pathToFileURL(entry).href)})).listen({ port: 0 })`
      for (const args of [[entry], ["--input-type=module", "--eval", listen]]) {
        const child = track(
          Bun.spawn(["node", older, ...args], {
            env: { ...process.env, PORT: String(freePort()) },
            stdout: "ignore",
            stderr: "pipe",
          }),
        )
        const stderr = await new Response(child.stderr).text()
        expect([await child.exited, stderr.trim()]).toEqual([
          1,
          "HAMUR_E2086 This server needs Node 26 or newer; this is Node 24.24.0; see https://server.hamur.dev/errors/HAMUR_E2086",
        ])
      }
    },
    LOAD_TIMEOUT,
  )
})
