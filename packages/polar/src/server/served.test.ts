import { Database as SQLite } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join, resolve } from "node:path"
import { createApp, linkPackages, serveOutput, type FakeApp, type ServedOutput } from "../../../../tests/utils/app.ts"
import { customerState, signedWebhook, stateChanged, WEBHOOK_SECRET } from "../../../../tests/utils/polar.ts"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { tablesOf } from "../../test/databases.ts"

const REPO = resolve(import.meta.dir, "../../../..")
const DEFINE_CONFIG = JSON.stringify(join(REPO, "packages/hamur/src/config/use.ts"))
const TIMEOUT = 90_000
const WEBHOOK = "/_hamur/polar/webhook"
const tables = await tablesOf("sqlite")

const FILES = {
  "app/env.ts": `import { defineEnv } from "hamur";
const optional = (value) => value ?? "";
export default defineEnv({ POLAR_ACCESS_TOKEN: { schema: optional }, POLAR_WEBHOOK_SECRET: { schema: optional } });
`,
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/pricing.ts": `export default () => "pricing";`,
  "app/pages/account.ts": `export default () => "account";`,
  "wrangler.jsonc": `{ "d1_databases": [{ "binding": "DB", "database_name": "app", "database_id": "x" }] }`,
  "server/index.ts": `import { requireUser } from "@hamur/auth/middleware";
import { defineServer } from "hamur/server";
export default defineServer({ middleware: [{ route: "/**", handler: requireUser }] });
`,
}

const config = (preset: string) => `import auth from "@hamur/auth";
import db from "@hamur/db";
import polar from "@hamur/polar";
import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({
  framework: "fake",
  preset: "${preset}",
  site: { url: "https://example.com" },
  use: [
    auth(),
    db({ migrate: ${preset === "cloudflare" ? "false" : '"start"'} }),
    polar({
      server: "sandbox",
      accessToken: env("POLAR_ACCESS_TOKEN"),
      webhookSecret: env("POLAR_WEBHOOK_SECRET"),
      products: { "pro-monthly": { interval: "month", benefits: ["pro"] }, handbook: { benefits: ["handbook"] } },
    }),
  ],
}));`

/** Serves the Worker of `root` with a D1 stand-in on a file, whose tables wrangler would have made. */
const worker = (
  root: string,
) => `import { fakeD1 } from ${JSON.stringify(join(REPO, "packages/db/src/connectors/d1-fake.ts"))};
const DB = fakeD1(${JSON.stringify(join(root, ".data/db.sqlite"))});
const tables = ${JSON.stringify(tables)};
for (const statement of tables.split(";").filter((text) => text.trim())) await DB.prepare(statement).run();
const env = { ...process.env, DB };
Bun.plugin({ name: "cloudflare-workers", setup: (build) => build.module("cloudflare:workers", () => ({ exports: { env }, loader: "object" })) });
const { default: worker } = await import(${JSON.stringify(join(root, ".output/server/index.mjs"))});
const context = { waitUntil() {}, passThroughOnException() {} };
Bun.serve({ port: Number(process.env.PORT), hostname: process.env.HOST, fetch: (request) => worker.fetch(request, env, context) });
`

const ENV = {
  HAMUR_KEY: Buffer.from(new Uint8Array(32).fill(7)).toString("base64url"),
  POLAR_ACCESS_TOKEN: "polar_oat_s3cret",
  POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET,
}

for (const preset of ["bun", "node", "cloudflare"] as const) {
  describe(`on the ${preset} preset`, () => {
    let app: FakeApp
    let output: ServedOutput
    let warnings: string[]
    beforeAll(async () => {
      app = await createApp(FILES, config(preset))
      await linkPackages(app.root)
      const warn = spyOn(console, "warn")
      try {
        await build(await createContext({ rootDir: app.root }))
        warnings = warn.mock.calls.map((call) => String(call[0]))
      } finally {
        warn.mockRestore()
      }
      if (preset === "cloudflare") {
        await app.write(".data/.gitkeep", "")
        await app.write("worker/.output/server/index.mjs", worker(app.root))
        output = await serveOutput(join(app.root, "worker"), "bun", ENV)
      } else output = await serveOutput(app.root, preset, ENV)
    }, TIMEOUT)
    afterAll(async () => {
      await output?.stop()
      await app?.cleanup()
    })

    const post = async (init: RequestInit) => (await fetch(`${output.origin}${WEBHOOK}`, init)).status
    const rows = () => {
      using file = new SQLite(join(app.root, ".data/db.sqlite"))
      file.run("PRAGMA busy_timeout = 5000")
      return file.query("select server, id, state from polar_customers").all() as Array<Record<string, string>>
    }

    test("the build warns of no storage mount that counts, since guests are counted in the database", async () => {
      const server = join(app.root, ".output/server")
      const files = (await readdir(server, { recursive: true })).filter((file) => file.endsWith(".mjs"))
      const texts = await Promise.all(files.map((file) => Bun.file(join(server, file)).text()))
      expect(texts.some((text) => text.includes("polar_guests"))).toBe(true)
      expect(warnings.filter((line) => line.includes("HAMUR_W2048"))).toEqual([])
    })

    test("a webhook is answered before the app's own guard, and stored", async () => {
      expect((await fetch(`${output.origin}/account`)).status).toBe(401)
      const later = await signedWebhook(
        stateChanged(new Date(Date.now() - 1000), customerState("u1", { benefits: ["pro"] })),
      )
      const earlier = await signedWebhook(stateChanged(new Date(Date.now() - 9000), customerState("u1")))
      expect([await post(later), await post(earlier), await post(later)]).toEqual([202, 202, 202])
      const [row, ...others] = rows()
      expect(others).toEqual([])
      expect(row).toMatchObject({ server: "sandbox", id: "u1" })
      expect(JSON.parse(row!.state!).benefits).toEqual([
        { grant: "grant-1", benefit: "pro", benefitId: null, licenseKey: null },
      ])
    })

    test("a request no secret signed is refused, and one that is too large", async () => {
      expect(await post({ method: "POST", body: "{}" })).toBe(403)
      const large = "x".repeat(8 * 1024 * 1024 + 1)
      expect(await post({ method: "POST", body: large })).toBe(403)
      expect(await post(await signedWebhook(large))).toBe(413)
      expect((await fetch(`${output.origin}${WEBHOOK}`)).status).toBe(401)
      for (let i = 0; i < 100 && !output.output().includes("HAMUR_W7219"); i++) await Bun.sleep(20)
      expect(output.output()).toContain("HAMUR_W7219")
      expect(output.output()).not.toMatch(/s3cret|whsec_|ada@example\.com/)
    })
  })
}
