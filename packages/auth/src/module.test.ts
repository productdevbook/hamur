import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../tests/utils/app.ts"
import module from "./index.ts"
import { diagnostic } from "hamur/kit"
import { cloudflareKV, memory, planetscale, sqlite } from "hamur/storage"
import { HAMUR_E5103 } from "./diagnostics/HAMUR_E5103.ts"
import { HAMUR_E5122 } from "./diagnostics/HAMUR_E5122.ts"
import { HAMUR_W5106 } from "./diagnostics/HAMUR_W5106.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const TIMEOUT = 120_000
const KEY = Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

test("the module is named auth", () => {
  expect(module.meta).toEqual({ name: "auth", hooks: ["auth:singleUse"] })
})

const ROUTES: Record<string, string> = {
  "POST /login": `import { setUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  const name = new URL(event.request.url).searchParams.get("name") ?? "ada";
  await setUserSession(event, { user: { name }, secure: { token: "t-" + name }, prefs: { theme: "dark", size: 1 } });
  return { id: (await getUserSession(event)).id };
};`,
  "POST /prefs": `import { setUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  const session = await setUserSession(event, { prefs: { size: 2 }, user: { name: "ada" } });
  return { session, id: (await getUserSession(event)).id };
};`,
  "POST /promote": `import { setUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  await setUserSession(event, { user: { name: "ada", admin: true } });
  return { id: (await getUserSession(event)).id };
};`,
  "POST /replace": `import { replaceUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  const user = (await getUserSession(event)).user;
  await replaceUserSession(event, { user, plan: "pro" });
  return getUserSession(event);
};`,
  "POST /drop-user": `import { replaceUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  const before = (await getUserSession(event)).id;
  await replaceUserSession(event, { prefs: {} });
  return { before, after: await getUserSession(event) };
};`,
  "POST /both": `import { setUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  await Promise.all([setUserSession(event, { a: 1 }), setUserSession(event, { b: 2 })]);
  await Promise.all([setUserSession(event, { nested: { a: 1 } }), setUserSession(event, { nested: { b: 2 } })]);
  return getUserSession(event);
};`,
  "POST /anonymous-undefined": `import { setUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  const before = (await getUserSession(event)).id;
  await setUserSession(event, { user: undefined, z: 1 });
  return { before, after: (await getUserSession(event)).id };
};`,
  "POST /order": `import { setUserSession, getUserSession } from "@hamur/auth/server";
export default async (event) => {
  const reversed = new URL(event.request.url).searchParams.has("reversed");
  const before = (await getUserSession(event)).id;
  await setUserSession(event, { user: reversed ? { role: "x", name: "ada" } : { name: "ada", role: "x" } });
  return { before, after: (await getUserSession(event)).id };
};`,
  "GET /me": `import { getUserSession } from "@hamur/auth/server";
export default (event) => getUserSession(event);`,
  "GET /private": `import { requireUserSession } from "@hamur/auth/server";
export default async (event) => ({ name: (await requireUserSession(event)).user.name });`,
  "GET /cleared": `export default () => globalThis.__cleared ?? [];`,
  "plugin roles": `import { createError, definePlugin } from "hamur/server";
export default definePlugin((server) => {
  server.hooks.hook("auth:session:fetch", (session) => {
    if (session.user?.name === "eve") throw createError({ status: 403, message: "Banned" });
    session.roles = ["admin"];
  });
  server.hooks.hook("auth:session:clear", (session) => void (globalThis.__cleared ??= []).push({ id: session.id, name: session.user?.name }));
});`,
}

async function builtApp(config: string, files: Record<string, string> = ROUTES, options = ""): Promise<FakeApp> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ...files },
    `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth(${options})], ${config} }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return app
}

const buildError = async (config: string, options = ""): Promise<string> => {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";` },
    `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth(${options})], ${config} }));`,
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

const cookieOf = (response: Response, name = "__Host-hamur-auth"): string => {
  const line = response.headers.getSetCookie().find((entry) => entry.startsWith(`${name}=`))
  if (!line) throw new Error(`no ${name} cookie in ${JSON.stringify(response.headers.getSetCookie())}`)
  return line.split(";")[0]!
}

for (const runtime of ["bun", "node"] as const) {
  describe(`the module on the ${runtime} runtime`, () => {
    let app: FakeApp
    let server: ServedOutput
    beforeAll(async () => {
      app = await createApp(
        { "app/pages/index.ts": `export default () => "home";`, ...ROUTES },
        `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", use: [auth()] }));`,
      )
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      server = await serveOutput(app.root, runtime, { HAMUR_KEY: KEY })
    }, TIMEOUT)
    afterAll(async () => {
      await server?.stop()
      await app?.cleanup()
    })
    const call = (path: string, init: RequestInit = {}) => fetch(`${server.origin}${path}`, init)

    test("setUserSession, then getUserSession in a second request returns the user; the cookie id changes when user changes", async () => {
      const login = await call("/login", { method: "POST" })
      const cookie = cookieOf(login)
      expect(login.headers.get("set-cookie")).toContain("Max-Age=604800")
      const { id } = await login.json()
      const me = await (await call("/me", { headers: { cookie } })).json()
      expect(me).toEqual({ user: { name: "ada" }, secure: { token: "t-ada" }, prefs: { theme: "dark", size: 1 }, id })

      const prefs = await call("/prefs", { method: "POST", headers: { cookie } })
      const merged = await prefs.json()
      expect(merged.session.prefs).toEqual({ theme: "dark", size: 2 })
      expect(merged.id).toBe(id)

      const promote = await call("/promote", { method: "POST", headers: { cookie: cookieOf(prefs) } })
      const promoted = await promote.json()
      expect(promoted.id).not.toBe(id)
      const after = await (await call("/me", { headers: { cookie: cookieOf(promote) } })).json()
      expect([after.user, after.id]).toEqual([{ name: "ada", admin: true }, promoted.id])

      const replace = await call("/replace", { method: "POST", headers: { cookie: cookieOf(promote) } })
      expect(await replace.json()).toEqual({ user: { name: "ada", admin: true }, plan: "pro", id: promoted.id })
      expect(await (await call("/me", { headers: { cookie: cookieOf(replace) } })).json()).toEqual({
        user: { name: "ada", admin: true },
        plan: "pro",
        id: promoted.id,
      })
    })

    test("any change of user regenerates, removal included; key order and undefined do not", async () => {
      const cookie = cookieOf(await call("/login", { method: "POST" }))
      const dropped = await (await call("/drop-user", { method: "POST", headers: { cookie } })).json()
      expect(dropped.after).toEqual({ prefs: {}, id: expect.any(String) })
      expect(dropped.after.id).not.toBe(dropped.before)

      const anonymous = await (await call("/anonymous-undefined", { method: "POST" })).json()
      expect(anonymous.after).toBe(anonymous.before)

      const first = await call("/order", { method: "POST" })
      const ordered = await first.json()
      expect(ordered.after).not.toBe(ordered.before)
      const reversed = await (
        await call("/order?reversed", { method: "POST", headers: { cookie: cookieOf(first) } })
      ).json()
      expect([reversed.before, reversed.after]).toEqual([ordered.after, ordered.after])
    })

    test("setUserSession calls made together in one request compose", async () => {
      const both = await (await call("/both", { method: "POST" })).json()
      expect(both).toMatchObject({ a: 1, b: 2, nested: { a: 1, b: 2 } })
    })

    test("requireUserSession without a session answers 401", async () => {
      const response = await call("/private")
      expect([response.status, (await response.json()).message]).toEqual([401, "Unauthorized"])
      const cookie = cookieOf(await call("/login", { method: "POST" }))
      expect(await (await call("/private", { headers: { cookie } })).json()).toEqual({ name: "ada" })
    })

    test("GET _hamur/auth/session answers the public session through auth:session:fetch, private and varying by cookie", async () => {
      const anonymous = await call("/_hamur/auth/session")
      expect([anonymous.status, await anonymous.json()]).toEqual([200, {}])
      const cookie = cookieOf(await call("/login", { method: "POST" }))
      const response = await call("/_hamur/auth/session", { headers: { cookie } })
      expect(response.headers.get("cache-control")).toBe("private, no-store")
      expect(response.headers.get("vary")?.toLowerCase()).toContain("cookie")
      expect(await response.json()).toEqual({
        user: { name: "ada" },
        prefs: { theme: "dark", size: 1 },
        roles: ["admin"],
      })

      const eve = cookieOf(await call("/login?name=eve", { method: "POST" }))
      const banned = await call("/_hamur/auth/session", { headers: { cookie: eve } })
      expect([banned.status, (await banned.json()).message]).toEqual([403, "Banned"])
    })

    test("DELETE _hamur/auth/session clears through auth:session:clear and answers 204, under the origin check", async () => {
      const login = await call("/login", { method: "POST" })
      const cookie = cookieOf(login)
      const { id } = await login.json()
      const crossSite = await call("/_hamur/auth/session", {
        method: "DELETE",
        headers: { cookie, origin: "https://evil.example", "sec-fetch-site": "cross-site" },
      })
      expect(crossSite.status).toBe(403)
      expect(await (await call("/me", { headers: { cookie } })).json()).toMatchObject({ id })

      const cleared = await call("/_hamur/auth/session", {
        method: "DELETE",
        headers: { cookie, "sec-fetch-site": "same-origin" },
      })
      expect([cleared.status, await cleared.text()]).toEqual([204, ""])
      expect(
        cleared.headers
          .getSetCookie()
          .some((line) => line.startsWith("__Host-hamur-auth=;") && line.includes("Max-Age=0")),
      ).toBe(true)
      expect(await (await call("/cleared")).json()).toContainEqual({ id, name: "ada" })
    })
  })
}

test(
  "a built server without HAMUR_KEY does not start",
  async () => {
    const app = await builtApp(`preset: "bun"`, {})
    const env: Record<string, string | undefined> = { ...process.env, PORT: "0", HOST: "127.0.0.1" }
    delete env.HAMUR_KEY
    const child = Bun.spawn(["bun", join(app.root, ".output/server/index.mjs")], {
      cwd: app.root,
      env,
      stdout: "pipe",
      stderr: "pipe",
    })
    const code = await child.exited
    const output = (await new Response(child.stdout).text()) + (await new Response(child.stderr).text())
    expect(code).not.toBe(0)
    expect(output).toContain(
      diagnostic(
        {
          code: "HAMUR_E5121",
          message: "@hamur/auth needs HAMUR_KEY (run hamur create-key --env, or set it in the deployment)",
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "auth.session.storage is checked at build",
  async () => {
    expect(await buildError(`preset: "vercel"`, `{ session: { storage: "session" } }`)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5102",
          message: 'auth.session.storage "session" has no mount on the vercel preset; set storage.session',
        },
        {},
      ),
    )
    expect(await buildError(`preset: "cloudflare"`, `{ session: { storage: "session" } }`)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5102",
          message:
            'auth.session.storage "session" has no mount on the cloudflare preset; add a kv_namespaces entry with binding "SESSION" to the wrangler config, or set storage.session',
        },
        {},
      ),
    )
    expect(await buildError(`preset: "bun"`, `{ session: { storage: "users" } }`)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5102",
          message: 'auth.session.storage "users" has no mount on the bun preset; set storage.users',
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "a storage session keeps the user in the session store",
  async () => {
    const app = await builtApp(`preset: "bun"`, ROUTES, `{ session: { storage: "session" } }`)
    const server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
    try {
      const login = await fetch(`${server.origin}/login`, { method: "POST" })
      const cookie = cookieOf(login)
      expect(cookie.length).toBeLessThan(300)
      expect(await (await fetch(`${server.origin}/_hamur/auth/session`, { headers: { cookie } })).json()).toEqual({
        user: { name: "ada" },
        prefs: { theme: "dark", size: 1 },
        roles: ["admin"],
      })
      const { id } = await (await fetch(`${server.origin}/me`, { headers: { cookie } })).json()
      const dropped = await fetch(`${server.origin}/drop-user`, { method: "POST", headers: { cookie } })
      const { after } = await dropped.json()
      expect(after.id).not.toBe(id)
      const old = await (await fetch(`${server.origin}/me`, { headers: { cookie } })).json()
      expect([old.user, old.prefs, old.id === id]).toEqual([undefined, undefined, false])
      expect(await (await fetch(`${server.origin}/me`, { headers: { cookie: cookieOf(dropped) } })).json()).toEqual({
        prefs: {},
        id: after.id,
      })
    } finally {
      await server.stop()
    }
  },
  TIMEOUT,
)

test(
  "hamur dev writes HAMUR_KEY to .env once and uses it",
  async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";`, ".env": "OTHER=1" },
      `import auth from "@hamur/auth";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth()] }));`,
    )
    apps.push(app)
    await linkPackages(app.root)
    const before = process.env.HAMUR_KEY
    delete process.env.HAMUR_KEY
    const log = spyOn(console, "log").mockImplementation(() => {})
    try {
      await createContext({ rootDir: app.root, dev: true })
      const written = await readFile(join(app.root, ".env"), "utf8")
      const key = /^HAMUR_KEY=([A-Za-z0-9_-]{43})$/m.exec(written)?.[1]
      expect(written.startsWith("OTHER=1\nHAMUR_KEY=")).toBe(true)
      expect(process.env.HAMUR_KEY as string | undefined).toBe(key!)

      delete process.env.HAMUR_KEY
      await createContext({ rootDir: app.root, dev: true })
      expect(await readFile(join(app.root, ".env"), "utf8")).toBe(written)
      expect(log.mock.calls.filter((args) => String(args[0]).includes("Wrote HAMUR_KEY to .env"))).toHaveLength(1)
    } finally {
      log.mockRestore()
      if (before === undefined) delete process.env.HAMUR_KEY
      else process.env.HAMUR_KEY = before
    }
  },
  TIMEOUT,
)

test(
  "a literal password warns at build and replaces the app key for the user session",
  async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    let app: FakeApp
    try {
      app = await builtApp(`preset: "bun"`, ROUTES, `{ session: { password: "${"p".repeat(32)}" } }`)
      expect(
        warn.mock.calls.some((args) =>
          String(args[0]).includes(
            diagnostic(
              {
                code: "HAMUR_W5104",
                message:
                  'auth.session.password is a literal in the config file, which ends up in the repository; use env("NAME")',
              },
              {},
            ),
          ),
        ),
      ).toBe(true)
    } finally {
      warn.mockRestore()
    }
    const env: Record<string, string> = {}
    const server = await serveOutput(app.root, "bun", env)
    try {
      const cookie = cookieOf(await fetch(`${server.origin}/login`, { method: "POST" }))
      expect((await (await fetch(`${server.origin}/me`, { headers: { cookie } })).json()).user).toEqual({ name: "ada" })
    } finally {
      await server.stop()
    }
  },
  TIMEOUT,
)

const VOUCHERS = `hooks: { "auth:singleUse": (uses) => void uses.push("shop.vouchers") }`
const REDEEM = `import { consumeAuthToken } from "@hamur/auth/server";
export default (event) => consumeAuthToken(event, "", "redeem");`

test(
  "a use a module adds in auth:singleUse is checked against the session mount, after the names the app imports",
  async () => {
    const beforeBuild = async (config: string, files: Record<string, string> = {}): Promise<string> => {
      const app = await createApp(
        { "app/pages/index.ts": `export default () => "home";`, ...files },
        `import auth from "@hamur/auth";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [auth()], ${config} }));`,
      )
      apps.push(app)
      await linkPackages(app.root)
      const hamur = await createContext({ rootDir: app.root })
      return hamur.hooks.callHook("build:before").then(
        () => "",
        (error: Error) => error.message,
      )
    }
    const kv = `preset: "cloudflare", storage: ${JSON.stringify({ session: cloudflareKV({ binding: "SESSION" }) })}`
    const reason = "uses cloudflare-kv on the cloudflare preset"
    const refused = (name: string) => diagnostic(HAMUR_E5103, { name, what: "tokens", reason })
    const unmounted = (name: string) => diagnostic(HAMUR_E5122, { name, what: "tokens" })

    expect(refused("shop.vouchers")).toContain(
      '@hamur/auth: shop.vouchers needs an atomic increment for single-use tokens; the "session" mount uses cloudflare-kv on the cloudflare preset; set storage.session to dbStorage({}) of @hamur/db/storage, or to redis, planetscale or sqlite of hamur/storage',
    )
    expect(await beforeBuild(kv)).toBe("")
    expect(await beforeBuild(`${kv}, ${VOUCHERS}`)).toBe(refused("shop.vouchers"))
    expect(await beforeBuild(`preset: "vercel", ${VOUCHERS}`)).toBe(unmounted("shop.vouchers"))
    const redeem = { "server/redeem.ts": REDEEM }
    expect(await beforeBuild(`${kv}, ${VOUCHERS}`, redeem)).toBe(refused("consumeAuthToken"))
    expect(await beforeBuild(`preset: "vercel", ${VOUCHERS}`, redeem)).toBe(unmounted("consumeAuthToken"))

    for (const cap of [{ max: 1000 }, { maxBytes: 1_000_000 }])
      expect(
        await beforeBuild(`preset: "bun", storage: ${JSON.stringify({ session: memory(cap) })}, ${VOUCHERS}`),
      ).toBe(
        diagnostic(HAMUR_E5103, {
          name: "shop.vouchers",
          what: "tokens",
          reason: "uses memory with max or maxBytes, which can drop a count before its ttl",
        }),
      )
    expect(await beforeBuild(`preset: "bun", storage: ${JSON.stringify({ session: memory() })}, ${VOUCHERS}`)).toBe("")

    const ps = JSON.stringify({ session: planetscale({ url: "https://user:password@db.example.com" }) })
    expect(await beforeBuild(`preset: "cloudflare", storage: ${ps}, ${VOUCHERS}`)).toBe("")
    const file = JSON.stringify({ session: sqlite({ path: ".data/session.sqlite" }) })
    expect(await beforeBuild(`preset: "bun", storage: ${file}, ${VOUCHERS}`)).toBe("")
  },
  TIMEOUT,
)

test(
  "a bun server whose only single use comes from auth:singleUse warns at start that the fs mount counts in one process",
  async () => {
    const app = await builtApp(`preset: "bun", ${VOUCHERS}`, {})
    const server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY })
    try {
      const logged = server
        .output()
        .split("\n")
        .filter((line) => line.startsWith("{"))
        .map((line) => (JSON.parse(line) as { msg: string }).msg)
      expect(logged.filter((msg) => msg.startsWith("HAMUR_W5106"))).toEqual([diagnostic(HAMUR_W5106, { driver: "fs" })])
    } finally {
      await server.stop()
    }
  },
  TIMEOUT,
)
