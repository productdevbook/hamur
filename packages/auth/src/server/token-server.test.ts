import { join } from "node:path"
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { diagnostic } from "hamur/kit"
import { env } from "hamur"
import { cloudflareKV, redis } from "hamur/storage"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")

const SESSION_ENV = `import { defineEnv } from "hamur";\nexport default defineEnv({ SESSION_KEY: { default: "" } });\n`

const FILES: Record<string, string> = {
  "app/pages/index.ts": `export default () => "home";`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nexport { issue, verify } from "./tokens.ts";\nexport default defineServer({});\n`,
  "server/tokens.ts": `import { consumeAuthToken, createAuthToken } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
export const issue = defineHandler({ route: "/token/issue", method: "POST", raw: true, handler: async (input, { event }) => ({ token: await createAuthToken(event, { purpose: "verify-email", data: { userId: "u1", email: "ada@example.com" } }) }) });
export const verify = defineHandler({ route: "/token/verify", method: "POST", raw: true, handler: async (input, { event }) => consumeAuthToken(event, new URL(event.request.url).searchParams.get("token") ?? "", "verify-email") });
`,
}

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function builtApp(config: string): Promise<FakeApp> {
  const app = await createApp(
    { ...FILES, "app/env.ts": SESSION_ENV },
    `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth()], ${config} }));`,
  )
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

async function buildError(config: string): Promise<string> {
  const app = await createApp(
    { ...FILES, "app/env.ts": SESSION_ENV },
    `import auth from "@hamur/auth";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth()], ${config} }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  return createContext({ rootDir: app.root })
    .then(build)
    .then(
      () => "",
      (error: Error) => error.message,
    )
}

const jsonLines = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as { level: string; msg: string })

describe("single-use tokens in a built node server with the fs session mount", () => {
  let app: FakeApp
  let server: ServedOutput
  beforeAll(async () => {
    app = await builtApp(`preset: "node"`)
    server = await serveOutput(app.root, "node", { HAMUR_KEY: KEY })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })

  const post = (path: string) => fetch(`${server.origin}${path}`, { method: "POST" })

  test("the start logs the one-process warning once, as a JSON line", () => {
    const warnings = jsonLines(server.output()).filter(
      (line) => line.level === "warn" && line.msg.startsWith("HAMUR_W5106 @hamur/auth: single-use"),
    )
    expect(warnings.map((line) => line.msg)).toEqual([
      diagnostic(
        {
          code: "HAMUR_W5106",
          message:
            '@hamur/auth: single-use tokens and challenges count on the "session" mount (fs) in this process only; run one process, or mount storage.session on redis, db or sqlite',
        },
        {},
      ),
    ])
  })

  test("a token verifies once; the replay answers 400 Token expired or already used", async () => {
    const { token } = (await (await post("/token/issue")).json()) as { token: string }
    const first = await post(`/token/verify?token=${encodeURIComponent(token)}`)
    expect([first.status, await first.json()]).toEqual([200, { userId: "u1", email: "ada@example.com" }])
    const replay = await post(`/token/verify?token=${encodeURIComponent(token)}`)
    expect([replay.status, ((await replay.json()) as { message?: string }).message]).toEqual([
      400,
      "Token expired or already used",
    ])
  })
})

test(
  "the session mount must give an atomic increment: a cloudflare build with the KV mount, an encrypted redis mount and a vercel build without a mount fail",
  async () => {
    expect(
      await buildError(
        `preset: "cloudflare", storage: ${JSON.stringify({ session: cloudflareKV({ binding: "SESSION" }) })}`,
      ),
    ).toBe(
      diagnostic(
        {
          code: "HAMUR_E5103",
          message:
            '@hamur/auth: consumeAuthToken needs an atomic increment for single-use tokens; the "session" mount uses cloudflare-kv on the cloudflare preset; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
        },
        {},
      ),
    )
    expect(
      await buildError(
        `preset: "bun", storage: ${JSON.stringify({ session: redis({ url: "redis://127.0.0.1:6379", encrypt: env("SESSION_KEY") }) })}`,
      ),
    ).toBe(
      diagnostic(
        {
          code: "HAMUR_E5103",
          message:
            '@hamur/auth: consumeAuthToken needs an atomic increment for single-use tokens; the "session" mount has encrypt, whose increment is not atomic; set storage.session to dbStorage({{}}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
        },
        {},
      ),
    )
    expect(await buildError(`preset: "vercel"`)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5122",
          message:
            "@hamur/auth: consumeAuthToken needs the session storage mount for single-use tokens; set storage.session",
        },
        {},
      ),
    )
  },
  TIMEOUT,
)
