import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { loadServer } from "./prerender-server.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const TIMEOUT = 60_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

test(
  "a cloudflare app with Durable Object websockets and its own Durable Object class prerenders its pages",
  async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "<h1>home</h1>";`,
        "wrangler.json": JSON.stringify({
          migrations: [{ tag: "v1", new_sqlite_classes: ["Counter", "HamurWebSocket"] }],
        }),
        "server/index.ts": `import { defineServer } from "hamur/server";
import { Counter } from "./counter.ts";
export { chat } from "./chat.ts";
export default defineServer({ exports: { Counter } });
`,
        "server/counter.ts": `import { DurableObject } from "cloudflare:workers";
export class Counter extends DurableObject {
  fetch() { return new Response("1"); }
}
`,
        "server/chat.ts": `import { defineHandler } from "hamur/server";
export const chat = defineHandler({
  route: "/ws/:room",
  websocket: { open(peer) { peer.send("hi"); } },
});
`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "cloudflare", cloudflare: { websocket: "durable" }, prerender: { routes: ["/"] } }));`,
    )
    apps.push(app)
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    expect(await Bun.file(join(app.root, ".output/public/index.html")).text()).toContain("<h1>home</h1>")
    const code = await Bun.file(join(app.root, ".output/server/index.mjs")).text()
    expect(code).toContain('"cloudflare:workers"')
    expect(code).toContain("HamurWebSocket")
  },
  TIMEOUT,
)

test(
  "the prerender gives a static import of cloudflare:workers stand-in classes and leaves an import() of it unresolved",
  async () => {
    const app = await createApp({})
    apps.push(app)
    await app.write(
      "server/index.mjs",
      `import { DurableObject, WorkerEntrypoint } from "cloudflare:workers";
import { EmailMessage } from "cloudflare:email";
import { connect } from "cloudflare:sockets";
import { prerenderEntry } from ${JSON.stringify(join(import.meta.dir, "../shared/prerender.ts"))};

class Room extends DurableObject {}
const specifier = "cloudflare:workers";
const dynamic = await import(specifier).then(() => "loaded", () => "missing");
let sockets = "";
try { connect(); } catch (error) { sockets = error.message; }
export default prerenderEntry({
  fetch: async () => new Response([new Room({ id: 1 }, { KEY: 2 }).env.KEY, typeof WorkerEntrypoint, typeof EmailMessage, dynamic, sockets].join("|")),
});
`,
    )
    const fetch = await loadServer({ entry: join(app.root, "server/index.mjs"), base: "", sharedData: false })
    expect(await (await fetch(new Request("http://localhost/"))).text()).toBe(
      "2|function|function|missing|cloudflare:sockets is only available on Workers",
    )
  },
  TIMEOUT,
)
