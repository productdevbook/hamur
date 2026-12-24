import { afterAll, afterEach, beforeEach, expect, setSystemTime, test } from "bun:test"
import { readFile, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { Database } from "bun:sqlite"
import type { HamurContext } from "hamur/kit"
import { createApp, linkPackages, type FakeApp as App } from "../../../tests/utils/app.ts"
import { track } from "../../../tests/utils/processes.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { fakeApp, type FakeApp } from "../test/fake-app.ts"
import type { runPolarCommand } from "./cli.ts"
import type { runDbCommand } from "../../db/src/cli.ts"
import type { FakeData } from "./fake/data.ts"
import type { PolarDeps } from "./server/request.ts"

const REPO = resolve(import.meta.dir, "../../..")
const DEFINE_CONFIG = JSON.stringify(join(REPO, "packages/hamur/src/config/use.ts"))
const TIMEOUT = 60_000
const VARIABLES = ["POLAR_ACCESS_TOKEN", "POLAR_WEBHOOK_SECRET", "HAMUR_TEST_BUILD", "HAMUR_SITE_URL"]
const TOKEN = "polar_oat_for_a_test"

const saved = new Map(VARIABLES.map((name) => [name, process.env[name]]))
const apps: App[] = []
const contexts: HamurContext[] = []
let polar: FakeApp
beforeEach(async () => {
  for (const name of VARIABLES) delete process.env[name]
  process.env.POLAR_ACCESS_TOKEN = TOKEN
  polar = await fakeApp()
})
afterEach(async () => {
  setSystemTime()
  for (const context of contexts.splice(0)) await context.hooks.callHook("close")
  for (const app of apps.splice(0)) await app.cleanup()
  await polar.close()
})
afterAll(() => {
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
})

const PRODUCTS = `products: { "pro-monthly": { interval: "month", benefits: ["pro"] }, handbook: { benefits: ["handbook"] } }, meters: ["api-calls"]`

interface AppInput {
  /** More options of `polar()`. */
  server?: string
  db?: string
  use?: (polar: string) => string
  config?: string
}

async function contextOf(
  prod: boolean,
  {
    server = "",
    db = '{ connections: { default: { connector: "bun-sqlite", path: import.meta.dir + "/.data/site.sqlite" } } }',
    use = (call) => call,
    config = 'site: { url: "https://shop.example" }, app: { baseURL: "/shop/" },',
  }: AppInput = {},
): Promise<HamurContext> {
  const app = await createApp(
    {
      "app/env.ts": `import { defineEnv } from "hamur";
export default defineEnv({ POLAR_ACCESS_TOKEN: { schema: (value) => value ?? "" }, POLAR_WEBHOOK_SECRET: { schema: (value) => value ?? "" } });
`,
      "app/pages/index.ts": `export default () => "home";`,
    },
    `import auth from "@hamur/auth";
import db from "@hamur/db";
import polar from "@hamur/polar";
import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({
  framework: "fake",
  ${config}
  use: [db(${db}), auth(), ${use(`polar({ ${PRODUCTS}, accessToken: env("POLAR_ACCESS_TOKEN"), webhookSecret: env("POLAR_WEBHOOK_SECRET"), ${server} })`)}],
}));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  const hamur = await createContext({ rootDir: app.root, dev: !prod, mode: prod ? "production" : "development" })
  contexts.push(hamur)
  return hamur
}

const DATABASE = ".data/site.sqlite"

/** Makes the tables as `hamur db migrate` does; the file of the database. */
async function migrated(hamur: HamurContext): Promise<string> {
  const { rootDir } = hamur.options
  const cli = (await import(Bun.resolveSync("@hamur/db/cli", rootDir))) as { runDbCommand: typeof runDbCommand }
  await cli.runDbCommand({ command: "migrate", out() {} }, hamur)
  return join(rootDir, DATABASE)
}

/** Polar on a wire that the test holds: the fake answers, and time passes only where the command waits. */
function wire(
  answer: (request: Request) => Promise<Response | undefined> = (request) => polar.fake.answer(request),
  waited: (ms: number) => unknown = () => {},
) {
  const sent: Array<{ method: string; host: string; at: number }> = []
  const waits: number[] = []
  let clock = 0
  const deps: PolarDeps = {
    async fetch(url, init) {
      const { host } = new URL(url)
      expect(new Headers(init.headers).get("authorization")).toBe(`Bearer ${TOKEN}`)
      sent.push({ method: init.method!, host, at: clock })
      return (await answer(new Request(url, init)))!
    },
    async sleep(ms) {
      waits.push(ms)
      clock += ms
      await waited(ms)
    },
    timeout: () => new AbortController().signal,
    now: () => clock,
  }
  return { deps, sent, waits }
}

async function run(command: "check" | "sync", hamur: HamurContext, deps?: PolarDeps, all = false) {
  const lines: string[] = []
  // The app's own copy, as the core loads it.
  const cli = (await import(Bun.resolveSync("@hamur/polar/cli", hamur.options.rootDir))) as {
    runPolarCommand: typeof runPolarCommand
  }
  const code = await cli.runPolarCommand(
    {
      command,
      all,
      out(line) {
        if (lines.push(line) > 500) throw new Error("the command goes on without an end")
      },
    },
    hamur,
    deps,
  )
  return { code, lines }
}

test(
  "check --prod is 0 for a Polar that has all, sends only GET, and 1 with the line for each difference",
  async () => {
    const hamur = await contextOf(true)
    const endpoint = async (request: Request) => {
      const response = await polar.fake.answer(request)
      if (new URL(request.url).pathname !== "/v1/webhooks/endpoints") return response
      const body = (await response!.json()) as { items: object[] }
      const items = body.items.map((item) => ({ ...item, url: "https://shop.example/shop/_hamur/polar/webhook" }))
      return Response.json({ ...body, items }, response)
    }
    const good = wire(endpoint)
    expect(await run("check", hamur, good.deps)).toEqual({
      code: 0,
      lines: ["Polar's production has what the config names"],
    })
    const bad = wire()
    const { code, lines } = await run("check", hamur, bad.deps)
    expect(code).toBe(1)
    expect(lines[0]).toBe(
      "no webhook endpoint of Polar's production sends to https://shop.example/shop/_hamur/polar/webhook",
    )
    expect(lines[1]).toStartWith("  polar webhooks create_webhook_endpoint --data '{")
    expect(lines.at(-1)).toBe("1 difference between the config and Polar's production")
    for (const { sent } of [good, bad]) {
      expect(new Set(sent.map(({ method }) => method))).toEqual(new Set(["GET"]))
      expect(new Set(sent.map(({ host }) => host))).toEqual(new Set(["api.polar.sh"]))
    }
  },
  TIMEOUT,
)

test(
  "check reports an archived plan without putting it back on sale or failing",
  async () => {
    const hamur = await contextOf(false, { server: 'server: "sandbox"' })
    const { deps } = wire(async (request) => {
      const response = await polar.fake.answer(request)
      if (new URL(request.url).pathname !== "/v1/products/") return response
      const body = (await response!.json()) as { items: Array<{ external_id: string; is_archived: boolean }> }
      for (const product of body.items) if (product.external_id === "pro-monthly") product.is_archived = true
      return Response.json(body, response)
    })
    expect(await run("check", hamur, deps)).toEqual({
      code: 0,
      lines: [
        `product "pro-monthly" is archived in Polar's sandbox and not on sale`,
        "The webhook endpoint is not checked without --prod: Polar does not reach hamur dev",
        "Polar's sandbox has what the config names",
      ],
    })
  },
  TIMEOUT,
)

test(
  "check without --prod asks the sandbox and leaves the endpoint out",
  async () => {
    const hamur = await contextOf(false, { server: 'server: "sandbox"' })
    const { deps, sent } = wire()
    expect(await run("check", hamur, deps)).toEqual({
      code: 0,
      lines: [
        "The webhook endpoint is not checked without --prod: Polar does not reach hamur dev",
        "Polar's sandbox has what the config names",
      ],
    })
    expect(new Set(sent.map(({ host }) => host))).toEqual(new Set(["sandbox-api.polar.sh"]))
  },
  TIMEOUT,
)

test(
  "the fake, a config without polar() and a check without site.url are errors, and nothing is asked",
  async () => {
    const { deps, sent } = wire()
    const fake = await contextOf(false)
    for (const command of ["check", "sync"] as const)
      await expect(run(command, fake, deps)).rejects.toThrow(
        'hamur polar reads Polar, and polar.server is "fake"; use --prod, or set "sandbox"',
      )
    const without = await contextOf(true, { use: () => "" })
    await expect(run("check", without, deps)).rejects.toThrow(
      "hamur polar needs @hamur/polar: bun add @hamur/polar, then add polar() to use",
    )
    const nowhere = await contextOf(true, { config: "" })
    await expect(run("check", nowhere, deps)).rejects.toThrow("@hamur/polar needs site.url")
    expect(sent).toEqual([])
  },
  TIMEOUT,
)

test(
  "a Polar that is down is told as that, and a variable that is not set by its name",
  async () => {
    const hamur = await contextOf(true)
    await expect(run("check", hamur, wire(async () => new Response(null, { status: 503 })).deps)).rejects.toThrow(
      "Polar answered 503 to GET /v1/products/",
    )
    process.env.POLAR_ACCESS_TOKEN = ""
    await expect(run("check", hamur, wire().deps)).rejects.toThrow(
      "polar.accessToken reads POLAR_ACCESS_TOKEN, which is not set",
    )
  },
  TIMEOUT,
)

/** Gives Polar `count` customers, the first of whom, or each, has had a subscription for some days. */
async function sold(count: number, each = false): Promise<void> {
  polar.state.now = Date.now() - 10 * 86_400_000
  await polar.act("holdWebhooks")
  await polar.act("pay", "u0", "pro-monthly")
  await polar.act("releaseWebhooks", { drop: true })
  const data = JSON.parse(await readFile(polar.file, "utf8")) as FakeData
  const [first] = data.customers
  const [subscription] = data.subscriptions
  for (let at = 1; at < count; at++) {
    const id = crypto.randomUUID()
    data.customers.push({ ...first!, id, externalId: `u${at}`, email: `u${at}@buyer.test` })
    if (each) data.subscriptions.push({ ...subscription!, id: crypto.randomUUID(), customer: id })
  }
  await writeFile(polar.file, JSON.stringify(data))
  polar.state.now = Date.now()
}

test(
  "sync --all fills an empty table within the rate, writes the access and leaves the telling to the app",
  async () => {
    const hamur = await contextOf(true)
    const file = await migrated(hamur)
    await sold(130)
    const { deps, sent } = wire()
    const { code, lines } = await run("sync", hamur, deps, true)
    expect(lines.at(-1)).toBe("Read 130 customers; nothing is due")
    expect(code).toBe(0)
    const db = new Database(file, { readonly: true })
    expect(
      db.query("select count(*) as n from polar_customers where server = 'production' and as_of is not null").get(),
    ).toEqual({ n: 130 })
    expect(db.query("select state from polar_customers where id = 'u0'").get()).toEqual({
      state: expect.stringContaining('"benefit":"pro"'),
    })
    expect(db.query("select count(*) as n from polar_events where emitted_at is not null").get()).toEqual({ n: 0 })
    db.close()
    expect(new Set(sent.map(({ method }) => method))).toEqual(new Set(["GET"]))
    for (const [at, { at: time }] of sent.entries())
      if (at > 0) expect(time - sent[at - 1]!.at).toBeGreaterThanOrEqual(200)
  },
  TIMEOUT,
)

test(
  "the sandbox gets a request a second, and sync without --all lists nobody",
  async () => {
    const hamur = await contextOf(false, { server: 'server: "sandbox"' })
    await migrated(hamur)
    await sold(3)
    const { deps, sent } = wire()
    expect((await run("sync", hamur, deps)).code).toBe(0)
    expect((await run("sync", hamur, deps, true)).lines.at(-1)).toBe("Read 3 customers; nothing is due")
    const gaps = sent.slice(1).map(({ at }, index) => at - sent[index]!.at)
    expect(gaps.filter((gap) => gap < 1000).length).toBeLessThanOrEqual(1)
  },
  TIMEOUT,
)

test(
  "sync waits when Polar has had too many calls, gives up after three minutes and goes on when it is run again",
  async () => {
    const hamur = await contextOf(true)
    await migrated(hamur)
    await sold(5)
    let states = 0
    const { deps, waits } = wire(async (request) =>
      request.url.endsWith("/state") && ++states > 2
        ? Response.json({ error: "RateLimitExceeded" }, { status: 429, headers: { "retry-after": "60" } })
        : polar.fake.answer(request),
    )
    const stopped = await run("sync", hamur, deps, true)
    expect(stopped.code).toBe(1)
    expect(stopped.lines.at(-1)).toBe(
      "Polar answers no more after 2 customers; run it again without --all later and it goes on from there",
    )
    expect(waits.filter((ms) => ms === 60_000)).toHaveLength(4)
    const again = await run("sync", hamur, wire().deps)
    expect(again).toEqual({ code: 0, lines: ["Read 3 customers; nothing is due"] })
  },
  TIMEOUT,
)

test(
  "sync ends when Polar's clock is behind, which has each customer due again",
  async () => {
    const hamur = await contextOf(true)
    await migrated(hamur)
    await sold(3)
    polar.state.now -= 86_400_000
    const { code, lines } = await run("sync", hamur, wire().deps, true)
    expect({ code, last: lines.at(-1) }).toEqual({ code: 0, last: "Read 3 customers; nothing is due" })
  },
  TIMEOUT,
)

test(
  "sync ends only when all are read, however far Polar's clock is behind",
  async () => {
    const hamur = await contextOf(true)
    await migrated(hamur)
    await sold(230, true)
    polar.state.now -= 2 * 86_400_000
    const { code, lines } = await run("sync", hamur, wire().deps, true)
    expect({ code, last: lines.at(-1) }).toEqual({ code: 0, last: "Read 230 customers; nothing is due" })
  },
  TIMEOUT,
)

test(
  "a customer who is read after Polar was away for a while is not told of as missing",
  async () => {
    const hamur = await contextOf(true)
    await migrated(hamur)
    await sold(5)
    let isAway = true
    const { deps } = wire(
      async (request) =>
        isAway && request.url.endsWith("/state") ? new Response(null, { status: 503 }) : polar.fake.answer(request),
      (ms) => {
        if (ms !== 60_000) return
        isAway = false
        polar.state.now += 61 * ms
        setSystemTime(new Date(Date.now() + 61 * ms))
      },
    )
    const { code, lines } = await run("sync", hamur, deps, true)
    expect({ code, last: lines.at(-1) }).toEqual({ code: 0, last: "Read 5 customers; nothing is due" })
  },
  TIMEOUT,
)

test(
  "sync sends the usage that waits, and gives up on a Polar that does not take it",
  async () => {
    const hamur = await contextOf(true)
    const file = await migrated(hamur)
    await sold(1)
    const db = new Database(file)
    const at = "2026-01-01T00:00:00.000Z"
    db.query(
      "insert into polar_usage (server, id, customer_id, meter, amount, used_at, due_at) values ('production', 'a', 'u0', 'api-calls', 3, ?1, ?1)",
    ).run(at)
    let isAway = true
    const posted: unknown[] = []
    const { deps, waits } = wire(async (request) => {
      if (new URL(request.url).pathname !== "/v1/events/ingest") return polar.fake.answer(request)
      if (isAway) return new Response(null, { status: 503 })
      posted.push(await request.json())
      return Response.json({ inserted: 1, duplicates: 0 })
    })
    const gaveUp = await run("sync", hamur, deps)
    expect(gaveUp).toEqual({
      code: 1,
      lines: expect.arrayContaining([expect.stringContaining("Polar answers no more")]),
    })
    expect(waits.filter((ms) => ms === 60_000)).toHaveLength(3)
    isAway = false
    expect((await run("sync", hamur, deps)).code).toBe(0)
    expect(posted).toEqual([
      {
        events: [
          { name: "api-calls", external_id: "a", external_customer_id: "u0", timestamp: at, metadata: { amount: 3 } },
        ],
      },
    ])
    expect(db.query("select count(*) as n from polar_usage").get()).toEqual({ n: 0 })
    db.close()
  },
  TIMEOUT,
)

test(
  "sync waits while another process has the list of customers",
  async () => {
    const hamur = await contextOf(true)
    await migrated(hamur)
    await sold(3)
    const asked = Promise.withResolvers<void>()
    const free = Promise.withResolvers<void>()
    const other = run(
      "sync",
      hamur,
      wire(async (request) => {
        if (new URL(request.url).pathname === "/v1/customers/") {
          asked.resolve()
          await free.promise
        }
        return polar.fake.answer(request)
      }).deps,
      true,
    )
    await asked.promise
    const { deps, waits } = wire(undefined, async (ms) => {
      if (ms !== 10_000) return
      free.resolve()
      await other
    })
    expect(await run("sync", hamur, deps)).toEqual({
      code: 0,
      lines: [
        "Another polar:sync is at the list of Polar's customers; waiting until it is done",
        "Read 0 customers; nothing is due",
      ],
    })
    expect(waits.filter((ms) => ms === 10_000)).toHaveLength(1)
    expect((await other).lines.at(-1)).toBe("Read 3 customers; nothing is due")
  },
  TIMEOUT,
)

test(
  "a customer whom Polar does not answer for is told of, and sync is then 1",
  async () => {
    const hamur = await contextOf(true)
    await migrated(hamur)
    await sold(5)
    const { deps } = wire(async (request) =>
      request.url.endsWith("/u3/state") ? new Response(null, { status: 503 }) : polar.fake.answer(request),
    )
    expect(await run("sync", hamur, deps, true)).toEqual({
      code: 1,
      lines: ["Read 4 customers; Polar did not answer for 1, who are due again within an hour"],
    })
  },
  TIMEOUT,
)

const BIN = join(REPO, "packages/hamur/bin/hamur.ts")

async function hamur(...args: string[]) {
  const child = track(
    Bun.spawn([process.execPath, BIN, "polar", ...args, "--format", "text"], {
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    }),
  )
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { out: out.trim(), err: err.trim(), code }
}

test(
  "hamur polar names the package that is missing, its commands and the fake",
  async () => {
    const bare = await createApp({ "app/pages/index.ts": `export default () => "home";` })
    apps.push(bare)
    const missing = await hamur("check", bare.root)
    expect(missing.code).toBe(1)
    expect(missing.err).toContain(
      "HAMUR_E0102 hamur polar needs @hamur/polar (bun add @hamur/polar, then add its call to use)",
    )
    const unknown = await hamur("pull")
    expect(unknown.code).not.toBe(0)
    expect(unknown.err).toContain("check or sync")
    const { rootDir } = (await contextOf(false)).options
    const fake = await hamur("sync", "--all", rootDir)
    expect(fake.code).toBe(1)
    expect(fake.err).toContain('HAMUR_E7228 hamur polar reads Polar, and polar.server is "fake"')
  },
  TIMEOUT,
)

test(
  "sync on d1 names the task and asks nothing",
  async () => {
    const hamur = await contextOf(true, {
      db: '{ connections: { default: { connector: "d1", binding: "DB" } } }',
      config: 'site: { url: "https://shop.example" }, preset: "cloudflare",',
    })
    const { deps, sent } = wire()
    await expect(run("sync", hamur, deps)).rejects.toThrow("through tasks.http: POST /_hamur/tasks/polar:sync")
    await expect(run("sync", hamur, deps, true)).rejects.toThrow(
      'POST /_hamur/tasks/polar:sync with { "payload": { "all": true } }',
    )
    expect(sent).toEqual([])
  },
  TIMEOUT,
)
