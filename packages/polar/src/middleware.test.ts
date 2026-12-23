import { Database as SQLite } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { createApp, linkPackages, serveOutput, type FakeApp, type ServedOutput } from "../../../tests/utils/app.ts"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import type { requireAccess } from "./middleware.ts"
import type { getBilling, hasAccess, refreshBilling } from "./server/index.ts"

const DEFINE_CONFIG = JSON.stringify(resolve(import.meta.dir, "../../hamur/src/config/use.ts"))
const TIMEOUT = 90_000
const fnId = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)

const FILES = {
  "app/env.ts": `import { defineEnv } from "hamur";
const optional = (value) => value ?? "";
export default defineEnv({ POLAR_ACCESS_TOKEN: { schema: optional }, POLAR_WEBHOOK_SECRET: { schema: optional } });
`,
  "app/pages/index.ts": `import { proOnly } from "#server";\nexport default () => typeof proOnly;`,
  "app/pages/pricing.ts": `export default () => "pricing";`,
  "app/pages/account.ts": `export default () => "account";`,
  "app/pages/pro.ts": `export default () => "the pro page";`,
  "app/pages/book.ts": `export default () => "the handbook";`,
  "server/index.ts": `import { requireAccess } from "@hamur/polar/middleware";
import { defineServer } from "hamur/server";
import { syncedGuard } from "./synced-guard.ts";
export { billing, login, report } from "./routes.ts";
export { rpcSocket } from "./rpc.ts";
export { proOnly } from "./pro-only.ts";
export default defineServer({
  plugins: [syncedGuard],
  middleware: [
    { route: "/pro", handler: requireAccess("pro") },
    { route: "/book", handler: requireAccess("handbook") },
    { route: "/typo", handler: requireAccess("por") },
  ],
});
`,
  "server/rpc.ts": `import { requireAccess } from "@hamur/polar/middleware";
import { hasAccess } from "@hamur/polar/server";
import { defineHandler } from "hamur/server";
const asks = defineHandler({ handler: (_, { event }) => hasAccess(event, "pro") });
const guarded = defineHandler({ middleware: [requireAccess("pro")], handler: () => true });
export const rpcSocket = defineHandler({ route: "/rpc", websocket: { origin: "any" }, jsonRpc: { methods: { asks, guarded } } });
`,
  "server/synced-guard.ts": `import { hasAccess } from "@hamur/polar/server";
import { createError, definePlugin } from "hamur/server";
export const syncedGuard = definePlugin((server) => {
  server.hooks.hook("syncedState:access", async ({ event }) => {
    if (!(await hasAccess(event, "pro"))) throw createError({ status: 403, message: "Not yours" });
  });
});
`,
  "server/pro-only.ts": `import { requireAccess } from "@hamur/polar/middleware";
import { defineHandler } from "hamur/server";
export const proOnly = defineHandler({ method: "GET", middleware: [requireAccess("pro")], handler: () => "for pro" });
`,
}

const routes = (login: string) => `import { requireAccess } from "@hamur/polar/middleware";
import { getBilling } from "@hamur/polar/server";
import { defineHandler } from "hamur/server";
${login}
export const billing = defineHandler({ route: "/api/billing", method: "GET", raw: true, handler: (_, { event }) => getBilling(event) });
export const report = defineHandler({
  route: "/api/report",
  method: "GET",
  cache: { maxAge: 60 },
  middleware: [requireAccess("pro")],
  handler: () => "the report",
});
`

/** Who pays is the user of the session, with a number for an ID, or what the app's own file says. */
const APPS = {
  "the session of auth()": {
    use: "auth(), ",
    customer: "",
    files: {
      "server/routes.ts": routes(`import { setUserSession } from "@hamur/auth/server";
export const login = defineHandler({ route: "/login", method: "POST", raw: true, async handler(_, { event }) {
  await setUserSession(event, { user: { id: Number(event.request.headers.get("x-user")) } });
  return { ok: true };
} });`),
    },
  },
  "the file of polar.customer": {
    use: "",
    customer: `customer: "server/customer.ts",`,
    files: {
      "server/customer.ts": `export default (event) => {
  const id = event.request.headers.get("x-user");
  return id ? { id: Number(id) } : null;
};
`,
      "server/routes.ts": routes(
        `export const login = defineHandler({ route: "/login", method: "POST", raw: true, handler: () => ({ ok: true }) });`,
      ),
    },
  },
}

for (const [name, { use, customer, files }] of Object.entries(APPS)) {
  describe(`a built server that knows its customers from ${name}`, () => {
    let app: FakeApp
    let server: ServedOutput
    const as = new Map<string | undefined, Record<string, string>>([[undefined, {}]])
    const call = (path: string, user?: string, accept = "application/json") =>
      fetch(`${server.origin}${path}`, { redirect: "manual", headers: { accept, ...as.get(user) } })
    const said = async (path: string, user?: string, accept?: string) => {
      const response = await call(path, user, accept)
      return [response.status, response.headers.get("location")]
    }

    beforeAll(async () => {
      app = await createApp(
        { ...FILES, ...files },
        `import auth from "@hamur/auth";
import db from "@hamur/db";
import polar from "@hamur/polar";
import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({
  framework: "fake",
  preset: "bun",
  site: { url: "https://example.com" },
  server: { syncedState: { path: "/sync" } },
  use: [${use}db({ migrate: "start" }), polar({
    accessToken: env("POLAR_ACCESS_TOKEN"),
    webhookSecret: env("POLAR_WEBHOOK_SECRET"),
    products: { "pro-monthly": { interval: "month", benefits: ["pro"] }, handbook: { benefits: ["handbook"] } },
    ${customer}
  })],
}));`,
      )
      await linkPackages(app.root)
      await build(await createContext({ rootDir: app.root }))
      server = await serveOutput(app.root, "bun", {
        HAMUR_KEY: Buffer.from(new Uint8Array(32).fill(7)).toString("base64url"),
        POLAR_ACCESS_TOKEN: "polar_oat_s3cret",
        POLAR_WEBHOOK_SECRET: "whsec_s3cret",
      })
      using file = new SQLite(join(app.root, ".data/db.sqlite"))
      const add = file.query("insert into polar_customers (server, id, state, as_of) values (?, ?, ?, ?)")
      const state = JSON.stringify({ benefits: [{ grant: "g1", benefit: "pro" }], subscriptions: [], meters: [] })
      add.run("production", "1", state, new Date().toISOString())
      add.run("sandbox", "2", state, new Date().toISOString())
      for (const user of ["1", "2"]) {
        const login = await fetch(`${server.origin}/login`, { method: "POST", headers: { "x-user": user } })
        const cookie = login.headers.getSetCookie().map((line) => line.split(";")[0]!)
        as.set(user, use === "" ? { "x-user": user } : { cookie: cookie.join("; ") })
      }
    }, TIMEOUT)
    afterAll(async () => {
      await server?.stop()
      await app?.cleanup()
    })

    test("a page is open to who has the benefit, and sends everyone else to the pricing page", async () => {
      expect(await (await call("/pro", "1", "text/html")).text()).toContain("the pro page")
      expect(await said("/book", "1", "text/html")).toEqual([302, "/pricing"])
      expect(await said("/pro", "2", "text/html")).toEqual([302, "/pricing"])
      expect(await said("/pro", undefined, "text/html")).toEqual([302, "/pricing"])
      expect([await said("/pro"), await said("/pro", "2")]).toEqual([
        [401, null],
        [403, null],
      ])
    })

    test("a handler answers 401 without a customer and 403 with one, whatever the request prefers", async () => {
      for (const path of ["/api/report", `/_hamur/fn/${fnId("proOnly")}`])
        for (const accept of ["application/json", "text/html"]) {
          expect(await said(path, undefined, accept), path).toEqual([401, null])
          expect(await said(path, "2", accept), path).toEqual([403, null])
          expect(await said(path, "1", accept), path).toEqual([200, null])
        }
      expect(await (await call("/api/report")).text()).toContain("Unauthorized")
      const refused = await (await call("/api/report", "2")).text()
      expect(refused).toContain('This needs \\"pro\\"')
      expect(refused).toContain('"benefit":"pro"')
    })

    test("a cached handler keeps no answer about a customer", async () => {
      const response = await call("/api/report", "1")
      expect(await response.text()).toContain("the report")
      expect(response.headers.get("cache-control")).toBe("private, no-store")
      expect((await call("/api/report")).status).toBe(401)
    })

    test("the billing is the customer's own, and a row of the sandbox opens nothing", async () => {
      const accessOf = async (user?: string) => {
        const response = await call("/api/billing", user)
        expect(response.headers.get("cache-control")).toBe("private, no-store")
        return ((await response.json()) as { access: string[] }).access
      }
      expect([await accessOf("1"), await accessOf("2"), await accessOf()]).toEqual([["pro"], [], []])
    })

    /** Sends a frame and gives the next one that comes back. */
    const socketOf = async (path: string, user: string) => {
      const socket = new WebSocket(`${server.origin.replace("http", "ws")}${path}`, {
        headers: as.get(user),
      } as unknown as string[])
      const opened = Promise.withResolvers<unknown>()
      socket.onopen = opened.resolve
      socket.onerror = opened.reject
      await opened.promise
      const ask = (frame: Record<string, unknown>) => {
        const answered = Promise.withResolvers<Record<string, unknown>>()
        socket.onmessage = ({ data }) => answered.resolve(JSON.parse(String(data)) as Record<string, unknown>)
        socket.send(JSON.stringify(frame))
        return answered.promise
      }
      return { ask, close: () => socket.close() }
    }

    test("an open JSON-RPC socket and synced state follow what the customer gains and loses", async () => {
      const rpc = await socketOf("/rpc", "1")
      const synced = await socketOf("/sync", "1")
      const setBenefits = (...benefits: string[]) => {
        using file = new SQLite(join(app.root, ".data/db.sqlite"))
        const granted = benefits.map((benefit) => ({ grant: "g1", benefit }))
        const state = JSON.stringify({ benefits: granted, subscriptions: [], meters: [] })
        file.query("update polar_customers set state = ? where server = 'production' and id = '1'").run(state)
      }
      const seen = async () => {
        const asks = await rpc.ask({ jsonrpc: "2.0", id: 1, method: "asks" })
        const guarded = await rpc.ask({ jsonrpc: "2.0", id: 2, method: "guarded" })
        const { t } = await synced.ask({ t: "sub", room: "r", key: "k" })
        return [asks.result, guarded.result, t]
      }
      try {
        expect(await seen()).toEqual([true, true, "val"])
        setBenefits()
        expect(await seen()).toEqual([false, undefined, "err"])
        setBenefits("pro")
        expect(await seen()).toEqual([true, true, "val"])
      } finally {
        setBenefits("pro")
        rpc.close()
        synced.close()
      }
    })

    test("a benefit the config does not list opens nothing, and the log says which it does", async () => {
      expect(await said("/typo", "1")).toEqual([500, null])
      const line = 'requireAccess: "por" is not in the benefits of polar.products (pro, handbook)'
      const message = JSON.stringify(line).slice(1, -1)
      for (let i = 0; i < 100 && !server.output().includes(message); i++) await Bun.sleep(20)
      expect(server.output()).toContain(message)
    })

    test("the client build keeps no server part of requireAccess", async () => {
      const dir = join(app.root, ".output/public")
      const names = (await readdir(dir, { recursive: true })).filter((path) => path.endsWith(".js"))
      const client = (await Promise.all(names.map((path) => readFile(join(dir, path), "utf8")))).join("\n")
      expect(client).toContain(fnId("proOnly"))
      expect(client).not.toContain("This needs")
      expect(client).not.toContain("polar_customers")
    })
  })
}

function typeChecks(functions: {
  hasAccess: typeof hasAccess
  getBilling: typeof getBilling
  refreshBilling: typeof refreshBilling
  requireAccess: typeof requireAccess
}) {
  void functions.hasAccess({ customer: "u1" }, "pro")
  functions.requireAccess("pro")
  // @ts-expect-error an ID alone could be one out of a request body
  void functions.hasAccess("u1", "pro")
  // @ts-expect-error an ID alone could be one out of a request body
  void functions.getBilling("u1")
  // @ts-expect-error an ID alone could be one out of a request body
  void functions.refreshBilling("u1")
}

test("a customer is an event or { customer }, never a string alone", () => {
  expect(typeof typeChecks).toBe("function")
})
