import { afterEach, expect, test } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { diagnostic } from "hamur/kit"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, serveOutput, type FakeApp, type ServedOutput } from "../../../tests/utils/app.ts"
import { HAMUR_E5103 } from "../../auth/src/diagnostics/HAMUR_E5103.ts"
import { HAMUR_E5122 } from "../../auth/src/diagnostics/HAMUR_E5122.ts"
import { HAMUR_E7116 } from "./diagnostics/HAMUR_E7116.ts"
import { HAMUR_E7118 } from "./diagnostics/HAMUR_E7118.ts"
import { HAMUR_W7117 } from "./diagnostics/HAMUR_W7117.ts"

const tenantIsr = (why: string) =>
  `routeRules["/blog/**"] sets isr, and this app serves tenants: ${why}; use swr or cache instead of isr`
const VERCEL_ISR = tenantIsr(
  "the vercel preset revalidates an isr page at the deployment's own host only and can answer a tenant's visitor with the base site's prerendered page",
)
const NETLIFY_ISR = tenantIsr(
  "the netlify preset keeps an isr page in Netlify's durable cache, which is not known to keep one per host, so one tenant's page could answer another's",
)
const PACKAGES = join(import.meta.dir, "../..")
const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")
const apps: FakeApp[] = []
const servers: ServedOutput[] = []

afterEach(async () => {
  for (const server of servers.splice(0)) await server.stop()
  for (const app of apps.splice(0)) await app.cleanup()
})

const CLIENT = '{ default: { connector: "client", dialect: "postgres", client: "./server/db/client.ts" } }'
const BUN_SQLITE = '{ default: { connector: "bun-sqlite", path: ".data/db.sqlite" } }'

const ROUTES = `import { cacheTag, defineHandler, revalidateTag } from "hamur/server";

let renders = 0;

export const page = defineHandler({
  route: "/page",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    await cacheTag(event, "posts");
    return new Response(\`\${process.env.PORT}:\${++renders}\`);
  },
});

export const publish = defineHandler({
  route: "/publish",
  method: "POST",
  raw: true,
  async handler() {
    await revalidateTag("posts");
    return new Response("published");
  },
});
`

/**
 * An app on the html adapter with `cms()` on `preset`, `storage` and `routeRules` as written, the database `connections`
 * and `db.migrate`.
 */
async function appOf(
  preset: string,
  options: {
    storage?: string
    routeRules?: string
    connections?: string
    site?: string
    cms?: string
    migrate?: "start"
    wrangler?: string
  } = {},
) {
  const { storage = "{}", routeRules = "{}", connections = CLIENT, site = "{}", cms = "cms()" } = options
  const dbOptions = `{ connections: ${connections}${options.migrate ? `, migrate: "${options.migrate}"` : ""} }`
  const imports = ["content", "db", "auth", "blob", "cms"]
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  const config = `${imports}
import { dbStorage } from ${JSON.stringify(join(PACKAGES, "db/src/storage/define.ts"))}
import { memory, planetscale, redis } from ${JSON.stringify(join(PACKAGES, "hamur/src/storage/index.ts"))}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
export default defineConfig(() => ({
  framework: "html",
  preset: ${JSON.stringify(preset)},
  use: [content(), db(${dbOptions}), auth(), blob(${preset === "cloudflare" ? "" : '{ driver: "s3" }'}), ${cms}],
  site: ${site},
  storage: ${storage},
  routeRules: ${routeRules},
}))`
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "content.config.ts": 'export default { collections: { blog: { type: "page", source: "blog/**/*.md" } } }',
      "server/db/client.ts": "export default {}",
      "wrangler.json": options.wrangler ?? '{ "r2_buckets": [{ "binding": "BLOB", "bucket_name": "x" }] }',
      "server/index.ts": 'export { page, publish } from "./routes.ts";\n',
      "server/routes.ts": ROUTES,
    },
    config,
  )
  apps.push(app)
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  await symlink(join(PACKAGES, "adapter-html"), join(app.root, "node_modules/@hamur/adapter-html"))
  return app
}

const buildError = (app: FakeApp) =>
  createContext({ rootDir: app.root })
    .then(build)
    .then(
      () => "",
      (error: Error) => error.message,
    )

const beforeBuild = async (app: FakeApp) =>
  (await createContext({ rootDir: app.root })).hooks.callHook("build:before").then(
    () => "",
    (error: Error) => error.message,
  )

test.each(["vercel", "netlify", "cloudflare"])(
  "a build on %s without a shared tag index fails, with the mount's driver in the message",
  async (preset) => {
    expect(await buildError(await appOf(preset))).toBe(diagnostic(HAMUR_E7116, { driver: "memory" }))
    expect(await buildError(await appOf(preset, { storage: '{ "cache:tags": memory() }' }))).toBe(
      diagnostic(HAMUR_E7116, { driver: "memory" }),
    )
    expect(await buildError(await appOf(preset, { storage: "{ cache: memory() }" }))).toBe(
      diagnostic(HAMUR_E7116, { driver: "memory" }),
    )
  },
  TIMEOUT,
)

test.each(["vercel", "netlify", "cloudflare"])(
  "a tag index on redis, planetscale or dbStorage passes the check on %s; cache stands in for an unset cache:tags",
  async (preset) => {
    const mounts = [
      '{ "cache:tags": redis() }',
      '{ "cache:tags": dbStorage({}) }',
      '{ "cache:tags": planetscale({ url: "https://user:password@db.example.com" }) }',
      "{ cache: redis() }",
      "{ cache: dbStorage({}) }",
    ]
    for (const storage of mounts) expect(await beforeBuild(await appOf(preset, { storage }))).toBe("")
    expect(await beforeBuild(await appOf(preset, { storage: '{ "cache:tags": redis(), cache: memory() }' }))).toBe("")
    expect(await buildError(await appOf(preset, { storage: '{ "cache:tags": memory(), cache: dbStorage({}) }' }))).toBe(
      diagnostic(HAMUR_E7116, { driver: "memory" }),
    )
  },
  TIMEOUT,
)

test(
  "an isr rule fails a vercel build with @hamur/cms, and with tenants the core refuses it on vercel and netlify",
  async () => {
    const storage = '{ "cache:tags": dbStorage({}) }'
    const routeRules = '{ "/blog/**": { isr: 60 } }'
    expect(await buildError(await appOf("vercel", { storage, routeRules }))).toBe(
      diagnostic(HAMUR_E7118, { pattern: '"/blog/**"' }),
    )
    expect(await beforeBuild(await appOf("netlify", { storage, routeRules }))).toBe("")

    const site = '{ tenants: [{ id: "a", url: "https://a.example.com", hosts: ["a.example.com"] }] }'
    expect(await buildError(await appOf("netlify", { storage, routeRules, site }))).toBe(NETLIFY_ISR)
    expect(await buildError(await appOf("vercel", { storage, routeRules, site }))).toBe(VERCEL_ISR)
    expect(await beforeBuild(await appOf("vercel", { storage, routeRules: '{ "/blog/**": { swr: 60 } }' }))).toBe("")
  },
  TIMEOUT,
)

test(
  "an isr rule fails a netlify build whose only tenants come from the CMS's tenant source",
  async () => {
    const storage = '{ "cache:tags": dbStorage({}), session: dbStorage({}) }'
    const routeRules = '{ "/blog/**": { isr: 60 } }'
    const cms = 'cms({ tenancy: { baseDomain: "sites.example.com" } })'
    expect(await buildError(await appOf("netlify", { storage, routeRules, cms }))).toBe(NETLIFY_ISR)
  },
  TIMEOUT,
)

test(
  "with cms.tenancy the session mount must count the handoff's tokens, and without it the default mount builds",
  async () => {
    const cms = 'cms({ tenancy: { baseDomain: "sites.example.com" } })'
    const tags = '"cache:tags": dbStorage({})'
    const wrangler = JSON.stringify({
      r2_buckets: [{ binding: "BLOB", bucket_name: "x" }],
      kv_namespaces: [{ binding: "SESSION", id: "x" }],
    })
    const use = { name: "cms.tenancy", what: "tokens" }
    expect(await buildError(await appOf("cloudflare", { storage: `{ ${tags} }`, cms, wrangler }))).toBe(
      diagnostic(HAMUR_E5103, { ...use, reason: "uses cloudflare-kv on the cloudflare preset" }),
    )
    expect(await beforeBuild(await appOf("cloudflare", { storage: `{ ${tags} }`, wrangler }))).toBe("")
    for (const preset of ["vercel", "netlify", "cloudflare"]) {
      expect(await buildError(await appOf(preset, { storage: `{ ${tags} }`, cms }))).toBe(diagnostic(HAMUR_E5122, use))
      expect(await beforeBuild(await appOf(preset, { storage: `{ ${tags}, session: dbStorage({}) }`, cms }))).toBe("")
      expect(await beforeBuild(await appOf(preset, { storage: `{ ${tags} }` }))).toBe("")
    }
    expect(await beforeBuild(await appOf("bun", { cms }))).toBe("")
  },
  TIMEOUT,
)

/** The `msg` of each JSON log line the server wrote. */
const output = (server: ServedOutput) =>
  server
    .output()
    .split("\n")
    .flatMap((line) => {
      try {
        return [String((JSON.parse(line) as { msg?: unknown }).msg)]
      } catch {
        return []
      }
    })

test(
  "a bun server on a memory tag index warns at start, and one on dbStorage does not",
  async () => {
    const memoryApp = await appOf("bun", { connections: BUN_SQLITE })
    await build(await createContext({ rootDir: memoryApp.root }))
    const warned = await serveOutput(memoryApp.root, "bun", { HAMUR_KEY: KEY })
    servers.push(warned)
    expect(output(warned)).toContain(diagnostic(HAMUR_W7117, { driver: "memory" }))

    const sharedApp = await appOf("bun", { connections: BUN_SQLITE, storage: '{ "cache:tags": dbStorage({}) }' })
    await build(await createContext({ rootDir: sharedApp.root }))
    const quiet = await serveOutput(sharedApp.root, "bun", { HAMUR_KEY: KEY })
    servers.push(quiet)
    expect(output(quiet).filter((line) => line.includes("HAMUR_W7117"))).toEqual([])
  },
  TIMEOUT,
)

test(
  "two bun processes on one dbStorage tag index and their own cache:pages: a publish on one misses the page cached by the other",
  async () => {
    const app = await appOf("bun", {
      connections: BUN_SQLITE,
      migrate: "start",
      storage: '{ "cache:tags": dbStorage({}), "cache:pages": memory() }',
      routeRules: '{ "/page": { cache: { maxAge: 3600, base: "cache:pages" } } }',
    })
    await build(await createContext({ rootDir: app.root }))
    const a = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
    servers.push(a)
    const b = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
    servers.push(b)
    const port = (server: ServedOutput) => new URL(server.origin).port
    const read = (server: ServedOutput) => fetch(`${server.origin}/page`).then((response) => response.text())

    expect(await read(a)).toBe(`${port(a)}:1`)
    expect(await read(a)).toBe(`${port(a)}:1`)
    expect(await read(b)).toBe(`${port(b)}:1`)
    expect(await read(b)).toBe(`${port(b)}:1`)

    expect((await fetch(`${a.origin}/publish`, { method: "POST" })).status).toBe(200)

    expect(await read(b)).toBe(`${port(b)}:2`)
    expect(await read(b)).toBe(`${port(b)}:2`)
    expect(await read(a)).toBe(`${port(a)}:2`)
  },
  TIMEOUT,
)
