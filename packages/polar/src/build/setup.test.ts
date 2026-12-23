import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { diagnostic } from "hamur/kit"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext, type CreateContextOptions } from "../../../hamur/src/build/context.ts"
import { kitState } from "../../../hamur/src/kit/context.ts"
import { nameTypes } from "./names.ts"

const REPO = resolve(import.meta.dir, "../../../..")
const DEFINE_CONFIG = JSON.stringify(join(REPO, "packages/hamur/src/config/use.ts"))
const TIMEOUT = 90_000
const VARIABLES = ["POLAR_ACCESS_TOKEN", "POLAR_WEBHOOK_SECRET", "HAMUR_TEST_BUILD", "HAMUR_SITE_URL"]

const saved = new Map(VARIABLES.map((name) => [name, process.env[name]]))
const apps: FakeApp[] = []
beforeEach(() => {
  for (const name of VARIABLES) delete process.env[name]
})
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})
afterAll(() => {
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
})

const PRODUCTS = `products: { "pro-monthly": { interval: "month", benefits: ["pro"] }, handbook: { benefits: ["handbook"] } }`
const SECRETS = `accessToken: env("POLAR_ACCESS_TOKEN"), webhookSecret: env("POLAR_WEBHOOK_SECRET")`
const PAGES = {
  "app/pages/index.ts": `export default () => "home";`,
  "app/pages/pricing.ts": `export default () => "pricing";`,
  "app/pages/account.ts": `export default () => "account";`,
}

interface AppInput {
  polar?: string
  use?: string
  /** More keys of the config. */
  config?: string
  files?: Record<string, string>
}

async function appOf({
  polar = "",
  use = "db(), auth()",
  config = `site: { url: "https://example.com" },`,
  files = PAGES,
}: AppInput = {}): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/env.ts": `import { defineEnv } from "hamur";
const optional = (value) => value ?? "";
export default defineEnv({ POLAR_ACCESS_TOKEN: { schema: optional }, POLAR_WEBHOOK_SECRET: { schema: optional } });
`,
      ...files,
    },
    `import auth from "@hamur/auth";
import db from "@hamur/db";
import polar from "@hamur/polar";
import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({
  framework: "fake",
  ${config}
  use: [polar({ ${PRODUCTS}, ${SECRETS}, ${polar} }), ${use}],
}));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => "",
    (error: Error) => error.message,
  )

const contextError = async (input: AppInput, options: CreateContextOptions = {}) =>
  failure(createContext({ rootDir: (await appOf(input)).root, ...options }))

/** What the `build:before` hooks of a build throw, and the warnings of the module. */
async function buildChecks(input: AppInput): Promise<{ error: string; warnings: string[] }> {
  const hamur = await createContext({ rootDir: (await appOf(input)).root })
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const error = await failure(hamur.hooks.callHook("build:before"))
    return { error, warnings: warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("_W72")) }
  } finally {
    warn.mockRestore()
  }
}

const message = (code: `HAMUR_${"E" | "W"}${number}`, text: string) => diagnostic({ code, message: text }, {})

describe("what the module needs", () => {
  test(
    "db() in use, and auth() or a file that says who is buying",
    async () => {
      expect(await contextError({ use: "auth()" })).toContain(
        message("HAMUR_E7203", "@hamur/polar needs db() in use: what a customer may open is kept in your database"),
      )
      expect(await contextError({ use: "db()" })).toContain(
        message(
          "HAMUR_E7204",
          "@hamur/polar does not know who is buying: add auth() to use, or name a file in polar.customer",
        ),
      )
    },
    TIMEOUT,
  )

  test(
    "polar.customer names a file with a default export, and auth() is then not needed",
    async () => {
      const customer = { use: "db()", polar: `customer: "server/customer.ts"` }
      expect(await contextError(customer)).toContain(
        message("HAMUR_E7205", 'polar.customer "server/customer.ts" does not exist'),
      )
      const file = (text: string) => ({ ...customer, files: { ...PAGES, "server/customer.ts": text } })
      expect(await contextError(file("export const customer = (event) => null;"))).toContain(
        message("HAMUR_E7205", 'polar.customer "server/customer.ts" does not default-export a function'),
      )
      expect(await contextError(file("export default (event) => null;"))).toBe("")
    },
    TIMEOUT,
  )

  test(
    "a default connection of db() for its tables, which a preset without a database of its own does not give",
    async () => {
      const use = `auth(), db({ connections: { app: { connector: "bun-sqlite", path: ":memory:" } } })`
      const site = `site: { url: "https://example.com" },`
      expect(await contextError({ use, config: `preset: "vercel", ${site}` })).toContain(
        message(
          "HAMUR_E7201",
          'db.connections must be an object with "default", which holds the tables of @hamur/polar (got app)',
        ),
      )
    },
    TIMEOUT,
  )
})

describe("polar:sync", () => {
  const scheduled = async (input: AppInput) =>
    (await createContext({ rootDir: (await appOf(input)).root })).options.scheduledTasks["*/5 * * * *"]

  test(
    "runs every 5 minutes beside the app's own tasks, on a preset that has a clock",
    async () => {
      const site = `site: { url: "https://example.com" },`
      const task = `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => {} });\n`
      const files = { ...PAGES, "server/tasks/one.ts": task, "server/tasks/two.ts": task }
      expect(await scheduled({})).toEqual(["polar:sync"])
      expect(await scheduled({ files, config: `${site} scheduledTasks: { "*/5 * * * *": "one" },` })).toEqual([
        "one",
        "polar:sync",
      ])
      expect(await scheduled({ files, config: `${site} scheduledTasks: { "*/5 * * * *": ["one", "two"] },` })).toEqual([
        "one",
        "two",
        "polar:sync",
      ])
      expect(await scheduled({ config: `preset: "static", ${site}` })).toBeUndefined()
    },
    TIMEOUT,
  )
})

describe("the devtools", () => {
  const toolsOf = async (dev: boolean, polar = "") => {
    const { devtools, serverDoors } = kitState(
      await createContext({ rootDir: (await appOf({ polar, use: "db(), auth()" })).root, dev }),
    )
    const door = serverDoors.find(({ name }) => name === "polar")!.file
    return {
      tab: devtools.tabs.find(({ name }) => name === "polar"),
      door: door.replaceAll("\\", "/").split("/").at(-1),
    }
  }

  test(
    "hamur dev has the tab, which acts with the fake and reads with the sandbox; a build has neither",
    async () => {
      const fake = await toolsOf(true)
      expect(fake.tab).toMatchObject({ module: "polar", view: { type: "module" } })
      expect(fake.door).toBe("door-fake-dev.ts")
      const sandbox = await toolsOf(true, `server: "sandbox"`)
      expect(sandbox.tab).toBeDefined()
      expect(sandbox.door).toBe("door-dev.ts")
      expect(await toolsOf(false)).toEqual({ tab: undefined, door: "door.ts" })
      process.env.HAMUR_TEST_BUILD = "1"
      expect(await toolsOf(false)).toEqual({ tab: undefined, door: "door-fake.ts" })
    },
    TIMEOUT,
  )
})

describe("a build", () => {
  test(
    "with the two secrets, a site.url and both pages has nothing to say",
    async () => {
      expect(await buildChecks({})).toEqual({ error: "", warnings: [] })
    },
    TIMEOUT,
  )

  test(
    "is refused on the static preset, without site.url, with the fake and without a secret",
    async () => {
      const errorOf = async (input: AppInput) => (await buildChecks(input)).error
      expect(await errorOf({ config: `preset: "static", site: { url: "https://example.com" },` })).toBe(
        message(
          "HAMUR_E7206",
          "@hamur/polar needs a server for Polar's webhooks, which the static preset does not have",
        ),
      )
      expect(await errorOf({ config: "" })).toBe(
        message("HAMUR_E7207", "@hamur/polar needs site.url: Polar sends the buyer back to it"),
      )
      expect(await errorOf({ polar: `server: "fake"` })).toBe(
        message(
          "HAMUR_E7208",
          'polar.server "fake" gives access to whoever presses Pay; a build takes "production" or "sandbox"',
        ),
      )
      expect(await errorOf({ polar: "accessToken: undefined" })).toBe(
        message("HAMUR_E7201", 'polar.accessToken must be env("NAME") (got undefined)'),
      )
    },
    TIMEOUT,
  )

  test(
    "takes the site.url of its environment",
    async () => {
      process.env.HAMUR_SITE_URL = "https://example.com"
      expect((await buildChecks({ config: "" })).error).toBe("")
    },
    TIMEOUT,
  )

  test(
    "warns of the sandbox and of a redirect that is no page",
    async () => {
      const { error, warnings } = await buildChecks({ polar: `server: "sandbox", redirect: { pricing: "/plans" }` })
      expect(error).toBe("")
      expect(warnings).toHaveLength(2)
      expect(warnings[0]).toContain(
        message("HAMUR_W7210", 'polar.server is "sandbox" in a production build: no payment is real'),
      )
      expect(warnings[1]).toContain(message("HAMUR_W7224", 'polar.redirect.pricing "/plans" is no page of the app'))
    },
    TIMEOUT,
  )

  test(
    "refuses @hamur/polar/server in client code",
    async () => {
      const page = `import * as polar from "@hamur/polar/server";\nexport default () => String(polar);\n`
      const app = await appOf({ files: { ...PAGES, "app/pages/index.ts": page } })
      expect(await failure(createContext({ rootDir: app.root }).then(build))).toContain(
        "HAMUR_E1370 @hamur/polar/server is refused by importProtection.client.deny and cannot be imported from client code",
      )
    },
    TIMEOUT,
  )
})

describe("hamur dev and tests", () => {
  test(
    "hamur dev starts with both variables unset, refuses production and asks the sandbox for a token",
    async () => {
      const dev = { dev: true }
      expect(await contextError({}, dev)).toBe("")
      expect(await contextError({ polar: `server: "sandbox"` }, dev)).toBe("")
      expect(await contextError({ polar: `server: "production"` }, dev)).toContain(
        message(
          "HAMUR_E7209",
          'polar.server "production" under hamur dev would charge real cards; leave the key out for the fake, or use "sandbox"',
        ),
      )
      expect(await contextError({ polar: `server: "sandbox", accessToken: undefined` }, dev)).toContain(
        message("HAMUR_E7201", 'polar.accessToken must be env("NAME") (got undefined)'),
      )
    },
    TIMEOUT,
  )

  test(
    "a test build starts with nothing set, whatever polar.server says",
    async () => {
      process.env.HAMUR_TEST_BUILD = "1"
      for (const server of ["production", "fake"]) {
        const app = await appOf({
          config: `preset: "bun",`,
          use: "db()",
          polar: `server: "${server}", customer: "server/customer.ts"`,
          files: { ...PAGES, "server/customer.ts": "export default (event) => null;" },
        })
        await build(await createContext({ rootDir: app.root }))
        const output = await serveOutput(app.root, "bun")
        try {
          expect((await fetch(output.origin)).status).toBe(200)
        } finally {
          await output.stop()
        }
      }
    },
    TIMEOUT,
  )
})

describe("a built server", () => {
  const CUSTOMER = { "server/customer.ts": "export default (event) => null;" }
  const CONFIG = {
    config: `preset: "bun", site: { url: "https://example.com" },`,
    use: "db()",
    polar: `server: "sandbox", customer: "server/customer.ts"`,
  }

  test(
    "says at its start which variable is not set",
    async () => {
      const app = await appOf({ ...CONFIG, files: { ...PAGES, ...CUSTOMER } })
      await build(await createContext({ rootDir: app.root }))
      const output = await serveOutput(app.root, "bun")
      await output.stop()
      const unset = (key: string, name: string) =>
        message("HAMUR_E7211", `polar.${key} reads ${name}, which is not set`)
      expect(output.output()).toContain(unset("accessToken", "POLAR_ACCESS_TOKEN"))
      expect(output.output()).toContain(unset("webhookSecret", "POLAR_WEBHOOK_SECRET"))
    },
    TIMEOUT,
  )

  test(
    "answers 503 with Retry-After when Polar is down, and only its log says why",
    async () => {
      const app = await appOf({
        ...CONFIG,
        files: {
          ...PAGES,
          ...CUSTOMER,
          "server/index.ts": `import { defineServer } from "hamur/server";
import { polarIsDown } from "./polar-is-down.ts";
export { buy } from "./buy.ts";
export default defineServer({ plugins: [polarIsDown] });
`,
          "server/polar-is-down.ts": `import { definePlugin } from "hamur/server";
const body = JSON.stringify({ error: "PolarFault", detail: "ada@example.com cannot pay" });
export const polarIsDown = definePlugin(() => {
  globalThis.fetch = async () => new Response(body, { status: 503, headers: { "retry-after": "30" } });
});
`,
          "server/buy.ts": `import { polarRequest } from "@hamur/polar/server";
import { defineHandler } from "hamur/server";
export const buy = defineHandler({
  route: "/buy",
  method: "GET",
  raw: true,
  handler: async () =>
    Response.json(await polarRequest("POST", "/v1/checkouts/", { body: { customer_email: "ada@example.com" } })),
});
`,
        },
      })
      await build(await createContext({ rootDir: app.root }))
      const output = await serveOutput(app.root, "bun", {
        POLAR_ACCESS_TOKEN: "polar_oat_s3cret",
        POLAR_WEBHOOK_SECRET: "whsec_s3cret",
      })
      try {
        const response = await fetch(`${output.origin}/buy`, { headers: { accept: "application/json" } })
        expect(response.status).toBe(503)
        expect(response.headers.get("retry-after")).toBe("30")
        expect(await response.json()).toEqual({ status: 503, message: "Service Unavailable" })
      } finally {
        await output.stop()
      }
      expect(output.output()).toContain(message("HAMUR_E7218", "Polar answered 503 to POST /v1/checkouts/"))
      expect(output.output()).not.toMatch(/s3cret|ada@example\.com|HAMUR_E7211/)
    },
    TIMEOUT,
  )

  test(
    "answers a refusal of Polar as the app says, and as a plain 500 when it says nothing",
    async () => {
      const app = await appOf({
        ...CONFIG,
        files: {
          ...PAGES,
          ...CUSTOMER,
          "server/index.ts": `import { defineServer } from "hamur/server";
import { polarRefuses } from "./polar-refuses.ts";
export { order, uncaught } from "./order.ts";
export default defineServer({ plugins: [polarRefuses] });
`,
          "server/polar-refuses.ts": `import { definePlugin } from "hamur/server";
const body = JSON.stringify({ error: "ResourceNotFound", detail: "no order of ada@example.com" });
export const polarRefuses = definePlugin(() => {
  globalThis.fetch = async () => new Response(body, { status: 404, headers: { "polar-version": "2027-01" } });
});
`,
          "server/order.ts": `import { PolarRefusedError, polarRequest } from "@hamur/polar/server";
import { defineHandler } from "hamur/server";
const read = () => polarRequest("GET", "/v1/orders/7c0a1f0e");
export const order = defineHandler({
  route: "/order",
  method: "GET",
  raw: true,
  async handler() {
    try {
      return Response.json(await read());
    } catch (error) {
      if (!(error instanceof PolarRefusedError)) throw error;
      const { status, type, detail } = error;
      return Response.json({ status, type, detail }, { status: 404 });
    }
  },
});
export const uncaught = defineHandler({
  route: "/uncaught",
  method: "GET",
  raw: true,
  handler: async () => Response.json(await read()),
});
`,
        },
      })
      await build(await createContext({ rootDir: app.root }))
      const output = await serveOutput(app.root, "bun", {
        POLAR_ACCESS_TOKEN: "polar_oat_s3cret",
        POLAR_WEBHOOK_SECRET: "whsec_s3cret",
      })
      const read = async (path: string) => {
        const response = await fetch(`${output.origin}${path}`, { headers: { accept: "application/json" } })
        expect(response.headers.has("retry-after")).toBe(false)
        return { status: response.status, body: await response.json() }
      }
      try {
        expect(await read("/order")).toEqual({
          status: 404,
          body: { status: 404, type: "ResourceNotFound", detail: "no order of ada@example.com" },
        })
        expect(await read("/uncaught")).toEqual({
          status: 500,
          body: { status: 500, message: "Internal Server Error" },
        })
      } finally {
        await output.stop()
      }
      expect(output.output()).toContain("Polar refused GET /v1/orders/<id> (404 ResourceNotFound)")
      expect(output.output()).not.toMatch(/s3cret|ada@example\.com/)
    },
    TIMEOUT,
  )
})

async function tscErrors(root: string): Promise<string[]> {
  const child = Bun.spawn([join(REPO, "node_modules/.bin/tsc"), "--noEmit", "-p", join(root, "tsconfig.json")], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const output = await new Response(child.stdout).text()
  await child.exited
  return output
    .split("\n")
    .filter((line) => line.includes("error TS"))
    .map((line) => line.replace(/^(\S+)\((\d+),\d+\): error TS.*$/, "$1:$2"))
}

describe("the types", () => {
  test(
    "typegen writes the names of the products, their benefits and the meters",
    async () => {
      const app = await appOf({ polar: `meters: ["api-calls"]` })
      await createContext({ rootDir: app.root })
      expect(await Bun.file(join(app.root, ".hamur/types/polar.d.ts")).text()).toBe(`declare module "@hamur/polar" {
  interface HamurPolar {
    product: "pro-monthly" | "handbook";
    benefit: "pro" | "handbook";
    meter: "api-calls";
  }
}

export {};
`)
    },
    TIMEOUT,
  )

  test(
    "a misspelt name does not type check, and an app without meters has no meter name",
    async () => {
      const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-polar-types-")))
      try {
        const redirect = { pricing: "/pricing", account: "/account" }
        await Bun.write(
          join(root, "types/polar.d.ts"),
          nameTypes({ products: { "pro-monthly": { benefits: ["pro"] } }, meters: [], redirect }),
        )
        await Bun.write(
          join(root, "checks.ts"),
          [
            `import type { BenefitName, MeterName, ProductName } from "@hamur/polar"`,
            `export const product: ProductName = "pro-monthly"`,
            `export const benefit: BenefitName = "pro"`,
            `export const wrongProduct: ProductName = "pro-montly"`,
            `export const wrongBenefit: BenefitName = "por"`,
            `export const wrongMeter: MeterName = "api-calls"`,
            "",
          ].join("\n"),
        )
        await Bun.write(
          join(root, "tsconfig.json"),
          JSON.stringify({
            extends: join(REPO, "tsconfig/base.json"),
            compilerOptions: {
              typeRoots: [join(REPO, "node_modules/@types")],
              paths: {
                hamur: [join(REPO, "packages/hamur/src/index.ts")],
                "hamur/*": [join(REPO, "packages/hamur/src/*/index.ts")],
                "@hamur/db": [join(REPO, "packages/db/src/index.ts")],
                "@hamur/polar": [join(REPO, "packages/polar/src/index.ts")],
              },
            },
            files: ["types/polar.d.ts", "checks.ts"],
          }),
        )
        const errors = await tscErrors(root)
        expect(errors.filter((line) => line.startsWith("checks.ts"))).toEqual([
          "checks.ts:4",
          "checks.ts:5",
          "checks.ts:6",
        ])
      } finally {
        await rm(root, { recursive: true, force: true })
      }
    },
    TIMEOUT,
  )
})
