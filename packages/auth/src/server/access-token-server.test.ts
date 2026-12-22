import { readFileSync } from "node:fs"
import { join } from "node:path"
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { defineHandler } from "hamur/server"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp, type ServedOutput } from "../../../../tests/utils/app.ts"
import { DIAGNOSTICS } from "../diagnostics.ts"
import type { User } from "../index.ts"
import type { requireAccessToken } from "../middleware.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(4)).toString("base64url")
const MIGRATION = `create table access_tokens (
  id text primary key, user_id text not null, name text not null, token_hash text not null, scopes text not null,
  expires_at text, last_used_at text, created_at text not null
);
`

const TENANT_MIGRATION = readFileSync(
  join(import.meta.dir, "../../../../apps/web/samples/auth/access-tokens-tenant.sql"),
  "utf8",
)
const BACKFILL = TENANT_MIGRATION.slice(TENANT_MIGRATION.indexOf("update "))

const MIGRATION_FILE = "server/db/migrations/0001_access_tokens.sql"
const TENANTS = `{ url: "https://base.test", tenants: [{ id: "a", hosts: ["a.test"], url: "https://a.test" }, { id: "b", hosts: ["b.test"], url: "https://b.test" }] }`

const FILES: Record<string, string> = {
  [MIGRATION_FILE]: MIGRATION,
  "server/token-user.ts": `export default async (id) => (id === "gone" ? null : { id, role: "member" });\n`,
  "server/policies/schema.cedarschema": `entity User;
entity Report;
action read appliesTo { principal: [User], resource: [Report], context: { scopes: Set<String> } };
`,
  "server/policies/reports.cedar": `permit (principal, action == Action::"read", resource)
when { context.scopes.contains("reports:read") };
`,
  "server/policies/entities.ts": `import { getUserSession } from "@hamur/auth/server";
import { defineEntities } from "hamur/server";
export default defineEntities({
  async principal(event) {
    const { accessToken, user } = event.context;
    const id = accessToken ? user.id : (await getUserSession(event)).user?.id;
    return id ? { type: "User", id } : null;
  },
  sources: { Report: (ids) => ids.map((id) => ({ id, attrs: {} })) },
});
`,
  "app/pages/guarded.ts": `import { read } from "hamur/app";
import { guarded } from "#server";
export const reads = { guarded: read(guarded, undefined, { lazy: true }) };
export default () => "guarded";
`,
  "shared/guard.ts": `export { requireAccessToken as guard } from "@hamur/auth/middleware";\n`,
  "server/steps.ts": `import { defineMiddleware, getPrincipal } from "hamur/server";
export const early = defineMiddleware(async ({ event }) => void (await getPrincipal(event)));
export const promote = defineMiddleware(({ event, next }) => {
  event.context.user = { ...event.context.user, id: event.context.user.id + "+" };
  return next();
});
`,
  "server/expose.ts": `import { definePlugin } from "hamur/server";
import { identity } from "./tokens.ts";
export default definePlugin((server) => {
  globalThis.identity = identity;
  globalThis.cleared = [];
  server.hooks.hook("auth:session:clear", (session) => void globalThis.cleared.push(session.user?.id));
});
`,
  "server/index.ts": `import { requireAccessToken } from "@hamur/auth/middleware";
import { defineServer } from "hamur/server";
import expose from "./expose.ts";
import { early } from "./steps.ts";
export { act, cached, guarded, loaded, ruled, me, report, rows, rpc, rpcSocket, session, who } from "./tokens.ts";
export default defineServer({
  plugins: [expose],
  middleware: [{ route: "/report", handler: early }, { route: "/guarded", handler: requireAccessToken }],
});
`,
  "server/tokens.ts": `import { requireAccessToken } from "@hamur/auth/middleware";
import { clearUserSession, createAccessToken, getUserSession, revokeAccessToken, setUserSession } from "@hamur/auth/server";
import { useDatabase } from "@hamur/db/server";
import { $fetch, createFetch, defineHandler, getPrincipal } from "hamur/server";
import { guard } from "../shared/guard.ts";
import { promote } from "./steps.ts";

export const identity = async (event) => ({
  token: event.context.user?.id ?? null,
  session: (await getUserSession(event)).user?.id ?? null,
  principal: (await getPrincipal(event))?.id ?? null,
});
export const withToken = defineHandler({ middleware: [requireAccessToken], handler: (_, { event }) => identity(event) });
export const promoted = defineHandler({ middleware: [requireAccessToken, promote], handler: (_, { event }) => identity(event) });
export const ruled = defineHandler({ route: "/ruled", method: "GET", middleware: [guard], handler: () => "ruled" });
export const withoutToken = defineHandler({ handler: (_, { event }) => identity(event) });
export const rpc = defineHandler({ route: "/rpc", jsonRpc: { methods: { withToken, promoted, withoutToken } } });
export const rpcSocket = defineHandler({ route: "/rpc/ws", websocket: { origin: "any" }, jsonRpc: { methods: { withToken, promoted, withoutToken } } });
export const who = defineHandler({ route: "/who", method: "GET", raw: true, handler: (_, { event }) => identity(event) });
export const loaded = defineHandler({ route: "/loaded", method: "GET", raw: true, handler: () => globalThis.loaded ?? {} });
export const guarded = defineHandler({ method: "GET", async handler(_, { event }) {
  const fetch = createFetch({ event, local: () => async ({ headers }) => Response.json(await $fetch("/who", { headers })) });
  globalThis.loaded = { read: await identity(event), fetch: await fetch("/who") };
  return "done";
} });
export const act = defineHandler({ route: "/act", method: "POST", raw: true, async handler(_, { event }) {
  const { login, idless, create, revoke, expire, appToken, exec, session, clear } = await event.request.json();
  if (login) await setUserSession(event, { user: { id: login } });
  if (idless) await setUserSession(event, { user: { name: idless } });
  if (create) return createAccessToken(event, create);
  if (revoke) await revokeAccessToken(event, revoke);
  if (expire) await useDatabase().run\`update access_tokens set expires_at = \${new Date(Date.now() - 1).toISOString()} where id = \${expire}\`;
  if (appToken) await useDatabase().run\`update access_tokens set tenant_id = null where id = \${appToken}\`;
  if (exec) await useDatabase().exec(exec);
  if (session) return getUserSession(event);
  if (clear) {
    await clearUserSession(event);
    return globalThis.cleared.splice(0);
  }
  return { done: true };
} });
export const rows = defineHandler({ route: "/rows", method: "GET", raw: true, handler: () => useDatabase().sql\`select * from access_tokens\` });
export const me = defineHandler({ route: "/me", method: "GET", raw: true, middleware: [requireAccessToken], handler: (_, { context }) => context });
export const cached = defineHandler({ route: "/cached", method: "GET", middleware: [guard], cache: { maxAge: 60, varies: ["authorization"] }, handler: () => "secret" });
export const session = defineHandler({ route: "/session", method: "POST", raw: true, middleware: [requireAccessToken], async handler(_, { event, context }) {
  const wrote = await setUserSession(event, { user: context.user }).then(() => "written", (error) => error.message);
  return { wrote, user: (await getUserSession(event)).user ?? null };
} });
export const report = defineHandler({ route: "/report", method: "GET", raw: true, middleware: [requireAccessToken], authorize: {
  action: "read",
  resource: () => ({ type: "Report", id: "1" }),
  context: (_, event) => ({ scopes: event.context.accessToken.scopes }),
}, handler: (_, { event }) => identity(event) });
`,
}

const TENANT_MODULES = {
  "modules/tenant-source.ts": `import { defineTenantSource } from "hamur/server";
export default defineTenantSource({ async lookup() { return undefined; } });
`,
  "modules/tenants.ts": `import { addTenantSource, createResolver, defineModule } from "hamur/kit";
export default defineModule({
  meta: { name: "tenants" },
  setup() { addTenantSource(createResolver(import.meta.url).resolve("tenant-source.ts")); },
});
`,
}

async function appOf(files: Record<string, string>, modules = "auth, db", site?: string): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      ...(modules.includes("tenants") ? TENANT_MODULES : {}),
      ...files,
    },
    `import auth from "@hamur/auth";
import db from "@hamur/db";
${modules.includes("tenants") ? 'import tenants from "./modules/tenants.ts";\n' : ""}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", ${site ? `site: ${site}, ` : ""}routeRules: { "/ruled": { swr: 60 } }, use: [${modules
      .split(", ")
      .map((name) =>
        name === "auth"
          ? `auth({ accessTokens: { user: "server/token-user.ts" } })`
          : name === "db"
            ? `db({ migrate: "start" })`
            : `${name}()`,
      )
      .join(", ")}] }));`,
  )
  await linkPackages(app.root)
  return app
}

describe("access tokens in a built app", () => {
  let app: FakeApp
  let server: ServedOutput
  beforeAll(async () => {
    app = await appOf(FILES)
    await build(await createContext({ rootDir: app.root }))
    server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })

  const act = (body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${server.origin}/act`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
  const login = async (id: string) =>
    (await act({ login: id })).headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ")
  const create = async (cookie: string, options: Record<string, unknown> = {}) =>
    (await (await act({ create: { name: "script", ...options } }, { cookie })).json()) as { id: string; token: string }
  const get = (path: string, token: string, headers: Record<string, string> = {}) =>
    fetch(server.origin + path, { headers: { authorization: `Bearer ${token}`, ...headers } })
  const rows = async () => (await (await fetch(`${server.origin}/rows`)).json()) as Array<Record<string, string | null>>

  test("a token works once created, is stored as a hash and writes last_used_at once a minute", async () => {
    const { id, token } = await create(await login("u1"), { scopes: ["reports:read"] })
    expect(token).toMatch(new RegExp(`^hamur_${id}_[A-Za-z0-9_-]{43}$`))
    const secret = token.slice(`hamur_${id}_`.length)
    const answer = await get("/me", token)
    expect([answer.status, answer.headers.get("cache-control"), await answer.json()]).toEqual([
      200,
      "private, no-store",
      { accessToken: { id, scopes: ["reports:read"] }, user: { id: "u1", role: "member" } },
    ])
    const used = (await rows()).find((row) => row.id === id)!
    expect(used.token_hash).toBe(new Bun.CryptoHasher("sha256").update(secret).digest("hex"))
    expect(used.last_used_at).toBeString()
    await get("/me", token)
    expect((await rows()).find((row) => row.id === id)).toEqual(used)
    expect(JSON.stringify(await rows())).not.toContain(secret)
    expect(server.output()).not.toContain(secret)
  })

  test("a revoked, expired, unknown, changed or malformed token and one without a user get the same 401", async () => {
    const cookie = await login("u1")
    const [revoked, expired, changed] = [
      await create(cookie),
      await create(cookie, { expiresIn: 60 }),
      await create(cookie),
    ]
    const userless = await create(await login("gone"))
    expect((await get("/me", revoked.token)).status).toBe(200)
    expect((await get("/me", expired.token)).status).toBe(200)
    await act({ revoke: revoked.id }, { cookie })
    await act({ expire: expired.id })
    const answers = []
    for (const token of [
      revoked.token,
      expired.token,
      changed.token.slice(0, -2) + (changed.token.endsWith("AA") ? "BB" : "AA"),
      `hamur_${crypto.randomUUID()}_${"a".repeat(43)}`,
      "hamur_x",
      userless.token,
    ]) {
      const answer = await get("/me", token, { accept: "application/json" })
      answers.push([
        answer.status,
        answer.headers.get("www-authenticate"),
        answer.headers.get("cache-control"),
        await answer.text(),
      ])
    }
    expect(answers[0]!.slice(0, 2)).toEqual([401, 'Bearer error="invalid_token"'])
    for (const answer of answers) expect(answer).toEqual(answers[0]!)
  })

  test("a user revokes only their own tokens", async () => {
    const { id, token } = await create(await login("u1"))
    await act({ revoke: id }, { cookie: await login("u2") })
    expect((await get("/me", token)).status).toBe(200)
    expect((await act({ revoke: id })).status).toBe(401)
  })

  test("a session cookie does not replace the token, and the token does not become a session", async () => {
    const cookie = await login("u2")
    const missing = await fetch(`${server.origin}/me`, { headers: { cookie } })
    expect([missing.status, missing.headers.get("www-authenticate")]).toEqual([401, "Bearer"])
    const { token } = await create(await login("u1"))
    const bearer = { authorization: `Bearer ${token}` }
    expect((await act({ create: { name: "more" } }, bearer)).status).toBe(401)
    const answer = await fetch(`${server.origin}/session`, { method: "POST", headers: { ...bearer, cookie } })
    expect(answer.headers.getSetCookie()).toEqual([])
    expect(await answer.json()).toEqual({
      wrote: diagnostic(
        { code: "HAMUR_E5118", message: "@hamur/auth: a request with an access token has no user session to write" },
        {},
      ),
      user: null,
    })
  })

  test("context.scopes reaches a policy through authorize.context", async () => {
    const cookie = await login("u1")
    const statuses = []
    for (const scopes of [["reports:read"], ["reports:write"], []])
      statuses.push((await get("/report", (await create(cookie, { scopes })).token)).status)
    expect(statuses).toEqual([200, 403, 403])
  })

  const AS_TOKEN = { token: "u1", session: null, principal: "u1" }
  const AS_COOKIE = { token: null, session: "u2", principal: "u2" }
  const call = (id: number, method: string) => ({ jsonrpc: "2.0", id, method })

  test("a JSON-RPC batch gives the token's user only to the method that requires the token", async () => {
    const cookie = await login("u2")
    const { token } = await create(await login("u1"))
    const answer = await fetch(`${server.origin}/rpc`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}`, cookie },
      body: JSON.stringify([call(1, "withToken"), call(2, "withoutToken"), call(3, "withToken")]),
    })
    expect(((await answer.json()) as Array<{ result: unknown }>).map(({ result }) => result)).toEqual([
      AS_TOKEN,
      AS_COOKIE,
      AS_TOKEN,
    ])
  })

  test("a JSON-RPC socket checks the token again for each frame, and a frame leaves no identity to the next", async () => {
    const owner = await login("u1")
    const { id, token } = await create(owner)
    const headers = { authorization: `Bearer ${token}`, cookie: await login("u2") }
    const socket = new WebSocket(`${server.origin.replace("http", "ws")}/rpc/ws`, { headers } as unknown as string[])
    const opened = Promise.withResolvers<unknown>()
    socket.onopen = opened.resolve
    socket.onerror = opened.reject
    await opened.promise
    const ask = async (method: string) => {
      const answered = Promise.withResolvers<{ result?: unknown; error?: unknown }>()
      socket.onmessage = ({ data }) => answered.resolve(JSON.parse(String(data)))
      socket.send(JSON.stringify(call(1, method)))
      return answered.promise
    }
    try {
      expect((await ask("withToken")).result).toEqual(AS_TOKEN)
      expect((await ask("withoutToken")).result).toEqual(AS_COOKIE)
      expect((await ask("promoted")).result).toEqual({ ...AS_TOKEN, token: "u1+", principal: "u1+" })
      expect((await ask("withoutToken")).result).toEqual(AS_COOKIE)
      await act({ revoke: id }, { cookie: owner })
      const refused = await ask("withToken")
      expect([refused.result, typeof refused.error]).toEqual([undefined, "object"])
    } finally {
      socket.close()
    }
  })

  test("a principal resolved before the token was checked does not decide for it", async () => {
    const { token } = await create(await login("u1"), { scopes: ["reports:read"] })
    for (const headers of [{}, { cookie: await login("u2") }] as Array<Record<string, string>>) {
      const answer = await get("/report", token, headers)
      expect([answer.status, await answer.json()]).toEqual([200, AS_TOKEN])
    }
  })

  test("a lazy read keeps the token's user, and its in-process request sends no cookie", async () => {
    const { token } = await create(await login("u1"))
    const page = await get("/guarded", token, { accept: "text/html", cookie: await login("u2") })
    expect(page.status).toBe(200)
    await page.text()
    expect(await (await fetch(`${server.origin}/loaded`)).json()).toEqual({
      read: AS_TOKEN,
      fetch: { token: null, session: null, principal: null },
    })
  })

  test("under a caching route rule a missing token is a 401, whatever name the middleware has", async () => {
    const missing = await fetch(`${server.origin}/ruled`)
    expect([missing.status, missing.headers.get("www-authenticate")]).toEqual([401, "Bearer"])
    expect((await get("/ruled", (await create(await login("u1"))).token)).status).toBe(200)
    expect((await fetch(`${server.origin}/ruled`)).status).toBe(401)
  })

  test("a cached handler whose middleware the build cannot read is refused at its first call", async () => {
    const { token } = await create(await login("u1"))
    expect((await get("/cached", token)).status).toBe(500)
    const message = diagnostic(
      {
        code: "HAMUR_E5117",
        message:
          "@hamur/auth: requireAccessToken cannot be used with cache or prerender: a stored answer is not checked",
      },
      {},
    )
    for (let i = 0; i < 100 && !server.output().includes(message); i++) await Bun.sleep(20)
    expect(server.output()).toContain(message)
  })

  test("a session user without an id gets no token", async () => {
    const answered = await act({ idless: "ada" })
    const cookie = answered.headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ")
    expect((await act({ create: { name: "script" } }, { cookie })).status).toBe(500)
    const message = diagnostic(
      {
        code: "HAMUR_E5116",
        message: "@hamur/auth: access tokens need the session user's id, a non-empty string or a number",
      },
      {},
    )
    for (let i = 0; i < 100 && !server.output().includes(message); i++) await Bun.sleep(20)
    expect(server.output()).toContain(message)
  })
})

describe("access tokens in an app with site.tenants", () => {
  let app: FakeApp
  let server: ServedOutput
  beforeAll(async () => {
    app = await appOf(
      {
        ...FILES,
        [MIGRATION_FILE]: MIGRATION.replace("created_at text not null", "created_at text not null, tenant_id text"),
      },
      undefined,
      TENANTS,
    )
    await build(await createContext({ rootDir: app.root }))
    server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })

  const BASE = "127.0.0.1"
  const act = (host: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${server.origin}/act`, {
      method: "POST",
      headers: { host, "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
  const create = async (host: string) => {
    const cookie = (await act(host, { login: "u1" })).headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ")
    return (await (await act(host, { create: { name: "script" } }, { cookie })).json()) as { id: string; token: string }
  }
  const me = async (host: string, token: string) => {
    const answer = await fetch(`${server.origin}/me`, {
      headers: { host, authorization: `Bearer ${token}`, accept: "application/json" },
    })
    return [answer.status, answer.headers.get("www-authenticate"), await answer.json()]
  }
  const rowOf = async (id: string) =>
    ((await (await fetch(`${server.origin}/rows`)).json()) as Array<Record<string, string | null>>).find(
      (row) => row.id === id,
    )!
  const REFUSED = [
    401,
    'Bearer error="invalid_token"',
    { status: 401, message: "This token is not valid for this site" },
  ]

  test("a token made on A is accepted on A and refused on B and on the base site before the handler", async () => {
    const { id, token } = await create("a.test")
    expect((await rowOf(id)).tenant_id).toBe("a")
    expect((await me("a.test", token))[0]).toBe(200)
    const used = await rowOf(id)
    expect(await me("b.test", token)).toEqual(REFUSED)
    expect(await me(BASE, token)).toEqual(REFUSED)
    expect(await rowOf(id)).toEqual(used)
  })

  test("a token made on the base site carries base and works only there", async () => {
    const { id, token } = await create(BASE)
    expect((await rowOf(id)).tenant_id).toBe("base")
    expect((await me(BASE, token))[0]).toBe(200)
    expect(await me("a.test", token)).toEqual(REFUSED)
  })

  const cookieOf = (answer: Response) =>
    answer.headers
      .getSetCookie()
      .map((line) => line.split(";")[0])
      .join("; ")
  const who = async (host: string, cookie: string) => {
    const answer = await fetch(`${server.origin}/who`, { headers: { host, cookie, accept: "application/json" } })
    return [answer.status, answer.headers.getSetCookie(), ((await answer.json()) as { session: string | null }).session]
  }

  test("a session made on A is signed out on B and on the base site, keeps its cookie there, and is read on A", async () => {
    const cookie = cookieOf(await act("a.test", { login: "u1" }))
    expect(await who("b.test", cookie)).toEqual([200, [], null])
    expect(await who(BASE, cookie)).toEqual([200, [], null])
    expect(await who("a.test", cookie)).toEqual([200, [], "u1"])
  })

  test("a login on B over A's cookie writes one session, of B alone and with nothing of A's", async () => {
    const cookie = cookieOf(await act("a.test", { login: "u1" }))
    const login = await act("b.test", { idless: "ada" }, { cookie })
    expect(login.status).toBe(200)
    expect(login.headers.getSetCookie()).toHaveLength(1)
    const own = cookieOf(login)
    expect(own.split("=")[0]).toBe(cookie.split("=")[0]!)
    expect(await (await act("b.test", { session: true }, { cookie: own })).json()).toEqual({
      id: expect.any(String),
      user: { name: "ada" },
    })
    expect(await who("a.test", own)).toEqual([200, [], null])
  })

  test("a logout on B leaves A's session, its cookie and the clear hook alone, and one on A ends it", async () => {
    const cookie = cookieOf(await act("a.test", { login: "u1" }))
    const other = await act("b.test", { clear: true }, { cookie })
    expect([other.status, other.headers.getSetCookie(), await other.json()]).toEqual([200, [], []])
    expect(await who("a.test", cookie)).toEqual([200, [], "u1"])
    const own = await act("a.test", { clear: true }, { cookie })
    expect([own.status, await own.json()]).toEqual([200, ["u1"]])
    expect(own.headers.getSetCookie()[0]).toContain("Max-Age=0")
  })

  test("the tokens made before the app had tenants work on the site the sample's update gives them", async () => {
    const { id, token } = await create("a.test")
    await act(BASE, { appToken: id })
    expect(await me(BASE, token)).toEqual(REFUSED)
    await act(BASE, { exec: BACKFILL })
    expect((await rowOf(id)).tenant_id).toBe("base")
    expect((await me(BASE, token))[0]).toBe(200)
    expect(await me("a.test", token)).toEqual(REFUSED)
  })

  test("an app token is refused by every route that requires a tenant's token", async () => {
    const { id, token } = await create("a.test")
    await act(BASE, { appToken: id })
    expect((await rowOf(id)).tenant_id).toBeNull()
    for (const host of ["a.test", "b.test", BASE]) expect(await me(host, token)).toEqual(REFUSED)
  })
})

describe("access tokens without auth.accessTokens", () => {
  let app: FakeApp
  let server: ServedOutput
  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "server/index.ts": `export { make } from "./make.ts";\n`,
        "server/make.ts": `import { createAccessToken, setUserSession } from "@hamur/auth/server";
import { defineHandler } from "hamur/server";
export const make = defineHandler({
  route: "/make",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    await setUserSession(event, { user: { id: "u1" } });
    return createAccessToken(event, { name: "script" });
  },
});
`,
      },
      `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [auth()] }));`,
    )
    await linkPackages(app.root)
    await build(await createContext({ rootDir: app.root }))
    server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
  }, TIMEOUT)
  afterAll(async () => {
    await server?.stop()
    await app?.cleanup()
  })

  test("createAccessToken names auth.accessTokens.user", async () => {
    expect((await fetch(`${server.origin}/make`, { method: "POST" })).status).toBe(500)
    const message = diagnostic(
      { code: "HAMUR_E5115", message: "@hamur/auth: access tokens need auth.accessTokens.user in hamur.config.ts" },
      {},
    )
    for (let i = 0; i < 100 && !server.output().includes(message); i++) await Bun.sleep(20)
    expect(server.output()).toContain(message)
  })
})

describe("the build checks of auth.accessTokens", () => {
  const apps: FakeApp[] = []
  afterEach(async () => {
    for (const app of apps.splice(0)) await app.cleanup()
  })
  const USER = { "server/token-user.ts": FILES["server/token-user.ts"]! }
  async function buildError(files: Record<string, string>, modules?: string, site?: string): Promise<string> {
    const app = await appOf(files, modules, site)
    apps.push(app)
    return createContext({ rootDir: app.root })
      .then(build)
      .then(
        () => "",
        (error: Error) => error.message,
      )
  }

  test(
    "the table, its columns, @hamur/db and the user file must be there",
    async () => {
      const migration = MIGRATION_FILE
      expect(await buildError({ ...USER, [migration]: MIGRATION.replace("user_id text not null, ", "") })).toBe(
        diagnostic({ code: "HAMUR_E5584", message: 'table "access_tokens" has no column "user_id"' }, {}),
      )
      expect(await buildError(USER)).toBe(
        diagnostic({ code: "HAMUR_E5583", message: 'no migration of "default" creates table "access_tokens"' }, {}),
      )
      expect(await buildError(USER, "auth")).toBe(
        diagnostic({ code: "HAMUR_E5108", message: "@hamur/auth: auth.accessTokens needs db() in use" }, {}),
      )
      const cached = `import { requireAccessToken } from "@hamur/auth/middleware";
import { defineHandler } from "hamur/server";

export const list = defineHandler({ method: "GET", route: "/list", middleware: [requireAccessToken], cache: { maxAge: 60 }, handler: () => 1 });
`
      expect(
        await buildError({
          ...USER,
          [migration]: MIGRATION,
          "server/list.ts": cached,
          "server/index.ts": `export { list } from "./list.ts";\n`,
        }),
      ).toContain(
        'export "list": requireAccessToken cannot be used with cache or prerender: a stored answer is not checked',
      )
      const own = {
        ...USER,
        [migration]: MIGRATION,
        "server/own.ts": `import { defineMiddleware } from "hamur/server";\nexport const requireAccessToken = defineMiddleware(({ next }) => next());\n`,
        "server/list.ts": cached.replace("@hamur/auth/middleware", "./own.ts"),
        "server/index.ts": `export { list } from "./list.ts";\n`,
      }
      expect(await buildError(own)).toBe("")
      expect(await buildError({})).toBe(
        diagnostic({ code: "HAMUR_E5125", message: 'Cannot find auth.accessTokens.user "server/token-user.ts"' }, {}),
      )
    },
    TIMEOUT,
  )

  test(
    "with site.tenants the table needs tenant_id",
    async () => {
      expect(await buildError({ ...USER, [MIGRATION_FILE]: MIGRATION }, undefined, TENANTS)).toBe(
        diagnostic(
          {
            code: "HAMUR_E5136",
            message: '@hamur/auth: table "access_tokens" has no column "tenant_id"; an app with tenants needs it',
          },
          {},
        ),
      )
    },
    TIMEOUT,
  )

  test(
    "a tenant source needs tenant_id as site.tenants does",
    async () => {
      const files = { ...USER, [MIGRATION_FILE]: MIGRATION }
      expect(await buildError(files, "auth, db, tenants")).toBe(
        diagnostic(
          {
            code: "HAMUR_E5136",
            message: '@hamur/auth: table "access_tokens" has no column "tenant_id"; an app with tenants needs it',
          },
          {},
        ),
      )
      const withColumn = MIGRATION.replace("created_at text not null", "created_at text not null, tenant_id text")
      expect(await buildError({ ...files, [MIGRATION_FILE]: withColumn }, "auth, db, tenants")).toBe("")
      const second = { "server/db/migrations/0002_tenant.sql": TENANT_MIGRATION }
      expect(await buildError({ ...files, ...second }, "auth, db, tenants")).toBe("")
    },
    TIMEOUT,
  )
})

test("the fix of a missing tenant_id names the update for the tokens that are there", () => {
  expect(DIAGNOSTICS.HAMUR_E5136.fix).toContain("update access_tokens set tenant_id = 'base'")
})

test("requireAccessToken types ctx.context and event.context", () => {
  const typed = (middleware: typeof requireAccessToken) =>
    defineHandler({
      middleware: [middleware],
      handler(_, { context, event }) {
        const user: User = context.user
        const scopes: string[] = context.accessToken.scopes
        const same: string[] | undefined = event.context.accessToken?.scopes
        return { user, scopes, same }
      },
    })
  expect(typeof typed).toBe("function")
})
