import { join } from "node:path"
import { afterEach, expect, test } from "bun:test"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 60_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const ROUTES = `import { defineHandler } from "hamur/server";
import { useStorage } from "hamur/server";

export const hit = defineHandler({
  route: "/hit",
  method: "POST",
  raw: true,
  async handler() {
    const kv = useStorage("sessions");
    await kv.setItem("user:1", { name: "Ada" });
    const cache = useStorage("cache");
    await cache.setItem("user:1", "cached");
    await cache.clear();
    return { count: await kv.increment("hits", 1), user: await kv.getItem("user:1"), keys: await kv.getKeys() };
  },
});
`

async function appOf(storage: string, preset: string, db = "{}"): Promise<FakeApp> {
  const config = `import db from "@hamur/db";
import { dbStorage } from "@hamur/db/storage";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, use: [db(${db})], storage: ${storage} }));`
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "server/index.ts": `export { hit } from "./routes.ts";\n`,
      "server/routes.ts": ROUTES,
    },
    config,
  )
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const buildError = (app: FakeApp) =>
  createContext({ rootDir: app.root })
    .then(build)
    .then(
      () => "",
      (error: Error) => error.message,
    )

test(
  "a dbStorage mount keeps its items in the default connection of the built server, on bun and node",
  async () => {
    for (const runtime of ["bun", "node"] as const) {
      const app = await appOf(`{ sessions: dbStorage({}), cache: dbStorage({}) }`, runtime)
      await build(await createContext({ rootDir: app.root }))
      const served = await serveOutput(app.root, runtime)
      try {
        const hit = () => fetch(`${served.origin}/hit`, { method: "POST" }).then((response) => response.json())
        expect(await hit()).toEqual({ count: 1, user: { name: "Ada" }, keys: ["hits", "user:1"] })
        expect(await hit()).toMatchObject({ count: 2 })
      } finally {
        await served.stop()
      }
    }
  },
  TIMEOUT,
)

test(
  "a dbStorage mount of a connection that is not configured fails the build, and the mount runs on the presets it lists",
  async () => {
    const missing = await appOf(`{ sessions: dbStorage({ connection: "analytics" }) }`, "bun")
    expect(await buildError(missing)).toContain(
      'HAMUR_E5516 Storage mount "sessions" uses the db driver with connection "analytics", which db.connections does not have',
    )
    const vercel = await appOf(
      `{ sessions: dbStorage({ connection: "main" }) }`,
      "vercel",
      `{ connections: { main: { connector: "bun-sql", url: "postgres://localhost/x" } } }`,
    )
    expect(await buildError(vercel)).not.toContain('Storage mount "sessions" uses the')
  },
  TIMEOUT,
)
