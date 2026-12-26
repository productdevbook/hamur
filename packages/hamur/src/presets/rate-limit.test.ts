import { afterAll, afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { fakeRedis } from "../../../../tests/utils/fake-redis.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { buildServer } from "../build/server.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { redis as redisMount } from "../storage/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 60_000
const apps: FakeApp[] = []
const served: ServedOutput[] = []
afterEach(async () => {
  for (const server of served.splice(0)) await server.stop()
  for (const app of apps.splice(0)) await app.cleanup()
})

const redis = fakeRedis()
afterAll(() => redis.stop())

const idOf = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)
const PAGES = { "app/pages/index.ts": `export default () => "home";` }
const STEP = {
  "server/index.ts": `import { defineServer } from "hamur/server";\nexport { login } from "./login.ts";\nexport default defineServer({});\n`,
  "server/guards.ts": `import { defineMiddleware } from "hamur/app";\nimport { rateLimit } from "hamur/server";\nexport const loginLimit = defineMiddleware({ server: rateLimit({ limit: 2, window: 60, key: ({ event, input }) => (input?.email ?? "") + "|" + event.url.pathname }) });\n`,
  "server/login.ts": `import { defineHandler } from "hamur/server";\nimport { loginLimit } from "./guards.ts";\nexport const login = defineHandler({ method: "POST", middleware: [loginLimit], handler: (input) => ({ hello: input.email }) });\n`,
}
const API = { "/api/items": `export default () => ({ ok: true });` }
const CALLER = { "app/pages/login.ts": `import { login } from "#server";\nexport default () => String(typeof login);` }

const config = (preset: string, extra: Record<string, unknown> = {}) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => (${JSON.stringify({ framework: "fake", preset, ...extra })}));`

async function appOf(files: Record<string, string>, configText: string): Promise<FakeApp> {
  const app = await createApp({ ...PAGES, ...files }, configText)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

async function warningsOf(files: Record<string, string>, configText: string): Promise<string[]> {
  const app = await appOf(files, configText)
  const warnings: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void warnings.push(line)
  try {
    await build(await createContext({ rootDir: app.root }))
  } finally {
    console.warn = warn
  }
  return warnings.filter((line) => line.includes("rateLimit"))
}

const RULE = { "/api/**": { rateLimit: { limit: 5, window: 60 } } }

describe("the rateLimit build checks", () => {
  test(
    "cloudflare warns once when a rule counts in memory",
    async () => {
      expect(await warningsOf(API, config("cloudflare", { routeRules: RULE }))).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2048",
            "rateLimit counts in memory on the cloudflare preset: each isolate counts alone; mount storage.ratelimit on a shared driver",
          ),
      ])
    },
    LOAD_TIMEOUT,
  )

  test(
    "cloudflare warns when only a step in server code uses rateLimit",
    async () => {
      expect(await warningsOf({ ...STEP, ...CALLER }, config("cloudflare"))).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2048",
            "rateLimit counts in memory on the cloudflare preset: each isolate counts alone; mount storage.ratelimit on a shared driver",
          ),
      ])
    },
    LOAD_TIMEOUT,
  )

  test(
    "no warning without a rule or a step, or with ratelimit on a shared driver",
    async () => {
      expect(await warningsOf(API, config("cloudflare"))).toEqual([])
      expect(
        await warningsOf(
          { ...STEP, ...CALLER },
          config("cloudflare", { storage: { ratelimit: redisMount({ url: "redis://127.0.0.1:1" }) } }),
        ),
      ).toEqual([])
    },
    LOAD_TIMEOUT,
  )

  test(
    "vercel and netlify warn per instance; bun and node keep one process and stay quiet",
    async () => {
      for (const platform of ["vercel", "netlify"]) {
        expect(await warningsOf(API, config(platform, { routeRules: RULE }))).toEqual([
          "[hamur] " +
            diagnostic(
              "HAMUR_W2048",
              `rateLimit counts in memory on the ${platform} preset: each instance counts alone; mount storage.ratelimit on a shared driver`,
            ),
        ])
      }
      for (const preset of ["bun", "node"])
        expect(await warningsOf({ ...API, ...STEP, ...CALLER }, config(preset, { routeRules: RULE }))).toEqual([])
    },
    LOAD_TIMEOUT,
  )

  test(
    "a static build says the rule is ignored",
    async () => {
      expect(
        await warningsOf({}, config("static", { routeRules: { "/x": { rateLimit: { limit: 5, window: 60 } } } })),
      ).toEqual(["[hamur] " + diagnostic("HAMUR_W2046", 'Route rule "/x" rateLimit is ignored on the static preset')])
    },
    LOAD_TIMEOUT,
  )
})

test(
  "a step on a handler limits its id-path calls, keyed by its input; server.requestIP comes from the config",
  async () => {
    const app = await appOf(STEP, config("bun", { server: { requestIP: { xForwardedFor: true } } }))
    await buildServer(await createContext({ rootDir: app.root }))
    const server = await import(`${join(app.root, ".output/server/index.mjs")}?v=${Date.now()}`)
    const call = (email: string) =>
      server.default.fetch(
        new Request(`http://localhost/_hamur/fn/${idOf("#server#login")}`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" },
          body: JSON.stringify({ email }),
        }),
      ) as Promise<Response>
    for (let i = 0; i < 2; i++) {
      const answer = await call("ada@example.com")
      expect([answer.status, answer.headers.get("ratelimit-remaining")]).toEqual([200, String(1 - i)])
      expect(await answer.json()).toEqual({ value: { hello: "ada@example.com" } })
    }
    const refused = await call("ada@example.com")
    expect([refused.status, refused.headers.get("x-hamur-fn"), refused.headers.get("ratelimit-remaining")]).toEqual([
      429,
      "error",
      "0",
    ])
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0)
    expect((await call("bob@example.com")).status).toBe(200)
  },
  LOAD_TIMEOUT,
)

test(
  "steps with the same options count per handler, listed on each handler or once in handlerMiddleware",
  async () => {
    const app = await appOf(
      {
        "server/index.ts": `import { defineServer } from "hamur/server";\nimport { every } from "./guards.ts";\nexport { login, signup, ping, pong } from "./auth.ts";\nexport default defineServer({ handlerMiddleware: [every] });\n`,
        "server/guards.ts": `import { defineMiddleware } from "hamur/app";\nimport { rateLimit } from "hamur/server";\nexport const loginLimit = defineMiddleware({ server: rateLimit({ limit: 5, window: 60 }) });\nexport const signupLimit = defineMiddleware({ server: rateLimit({ limit: 5, window: 60 }) });\nexport const every = defineMiddleware({ server: rateLimit({ limit: 7, window: 60 }) });\n`,
        "server/auth.ts": `import { defineHandler } from "hamur/server";\nimport { loginLimit, signupLimit } from "./guards.ts";\nexport const login = defineHandler({ method: "POST", middleware: [loginLimit], handler: () => "in" });\nexport const signup = defineHandler({ method: "POST", middleware: [signupLimit], handler: () => "up" });\nexport const ping = defineHandler({ method: "POST", handler: () => "ping" });\nexport const pong = defineHandler({ method: "POST", handler: () => "pong" });\n`,
      },
      config("bun", { server: { requestIP: { xForwardedFor: true } } }),
    )
    await buildServer(await createContext({ rootDir: app.root }))
    const server = await import(`${join(app.root, ".output/server/index.mjs")}?v=${Date.now()}`)
    const call = (name: string) =>
      server.default.fetch(
        new Request(`http://localhost/_hamur/fn/${idOf(`#server#${name}`)}`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.20" },
          body: "null",
        }),
      ) as Promise<Response>
    const statuses = async (name: string, times: number) => {
      const seen: number[] = []
      for (let i = 0; i < times; i++) seen.push((await call(name)).status)
      return seen
    }
    expect(await statuses("login", 3)).toEqual([200, 200, 200])
    expect(await statuses("signup", 3)).toEqual([200, 200, 200])
    expect(await statuses("login", 3)).toEqual([200, 200, 429])
    expect(await statuses("signup", 3)).toEqual([200, 200, 429])
    expect(await statuses("ping", 7)).toEqual([200, 200, 200, 200, 200, 200, 200])
    expect(await statuses("pong", 7)).toEqual([200, 200, 200, 200, 200, 200, 200])
    expect(await statuses("ping", 1)).toEqual([429])
  },
  LOAD_TIMEOUT,
)

test(
  "two servers on one redis mount share their counts",
  async () => {
    const app = await appOf(
      API,
      config("bun", {
        routeRules: { "/api/**": { rateLimit: { limit: 3, window: 86_400 } } },
        storage: { ratelimit: redisMount({ url: redis.url, base: "rl" }) },
      }),
    )
    await build(await createContext({ rootDir: app.root }))
    const one = await serveOutput(app.root, "bun")
    served.push(one)
    const two = await serveOutput(app.root, "bun")
    served.push(two)
    const statuses: number[] = []
    for (const origin of [one.origin, two.origin, one.origin, two.origin])
      statuses.push((await fetch(`${origin}/api/items`)).status)
    expect(statuses).toEqual([200, 200, 200, 429])
    expect(redis.commands).toContain("EVAL")
  },
  LOAD_TIMEOUT,
)
