import { expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createContext, type HamurContext } from "./context.ts"
import { createApp } from "../../../../tests/utils/app.ts"
import { typegen } from "./typegen.ts"
import type { ResolvedConfig } from "../config/types.ts"
import { env } from "../shared/env-ref.ts"
import { redis } from "../storage/index.ts"
import {
  envDefines,
  envExample,
  envNamesDts,
  envRefErrors,
  loadEnv,
  readEnvDeclarations,
  readEnvValues,
  type EnvState,
} from "./env.ts"

const read = (body: string) =>
  readEnvDeclarations(`import { defineEnv } from "hamur";\n${body}\n`, "/app/env.ts", "app/env.ts")
const entries = (object: string) => read(`export default defineEnv(${object});`)

test("names, public, static and a literal description are read from the text", () => {
  expect(
    entries(`{
  // a comment: { NOT_A_NAME: {} }
  API_KEY: {},
  "PORT": { schema: z.coerce.number(), default: "3000", description: 'Port of the "HTTP" server' },
  GA_ID: { public: true /* sent to the browser */, schema: z.string().startsWith("G-") },
  SHOW_DEBUG: { public: true, static: true, schema: (raw) => raw === "true", default: "false" },
}`),
  ).toEqual([
    { name: "API_KEY", public: false, static: false, file: "/app/env.ts" },
    {
      name: "PORT",
      public: false,
      static: false,
      description: 'Port of the "HTTP" server',
      default: "3000",
      schema: "z.coerce.number()",
      file: "/app/env.ts",
    },
    { name: "GA_ID", public: true, static: false, schema: 'z.string().startsWith("G-")', file: "/app/env.ts" },
    {
      name: "SHOW_DEBUG",
      public: true,
      static: true,
      default: "false",
      schema: '(raw) => raw === "true"',
      file: "/app/env.ts",
    },
  ])
})

test("each app/env.ts error has its message", () => {
  expect(() => read("const env = { A: {} };\nexport default env;")).toThrow(
    "app/env.ts must default-export defineEnv({ ... }) with an object literal",
  )
  expect(() => read("export default defineEnv(entries);")).toThrow(
    "app/env.ts must default-export defineEnv({ ... }) with an object literal",
  )
  expect(() => entries("{ ...shared }")).toThrow(
    "app/env.ts must default-export defineEnv({ ... }) with an object literal",
  )
  expect(() => entries("{ API_KEY: entry }")).toThrow("app/env.ts: HAMUR_E1137 API_KEY must be an object literal")
  expect(() => entries("{ API_KEY }")).toThrow("app/env.ts: HAMUR_E1137 API_KEY must be an object literal")
  expect(() => entries("{ GA_ID: { public: isPublic } }")).toThrow(
    "app/env.ts: HAMUR_E1135 public of GA_ID must be true or false",
  )
  expect(() => entries("{ HAMUR_X: {} }")).toThrow(
    "app/env.ts: HAMUR_E1139 HAMUR_X is reserved for Hamur's own settings",
  )
  expect(() => entries('{ "DB-URL": {} }')).toThrow("app/env.ts: HAMUR_E1138 DB-URL is not a valid variable name")
  expect(() => entries("{ NODE_ENV: {} }")).toThrow(
    "app/env.ts: HAMUR_E1140 NODE_ENV is set by hamur dev and hamur build",
  )
  expect(() => entries("{ TOKEN: { public: true }, TOKEN: {} }")).toThrow(
    "app/env.ts: HAMUR_E1141 TOKEN is declared twice",
  )
  expect(() => entries("{ SHOW_DEBUG: { static: true } }")).toThrow(
    "app/env.ts: HAMUR_E1142 SHOW_DEBUG has static without public: a static value is written into the bundles, so only a public one may be",
  )
})

const ENV_FILE = `const defineEnv = (entries) => entries;
export default defineEnv({
  API_SECRET: {},
  API_KEY: {},
  API_BASE: { public: true },
  SHOW_DEBUG: { public: true, static: true, schema: (raw) => raw === "on" },
  RETRIES: { default: "3", schema: (raw) => Number(raw) },
});
`

async function withEnvApp<T>(run: (root: string) => Promise<T>): Promise<T> {
  const root = await mkdtemp(join(tmpdir(), "hamur-env-ref-"))
  try {
    await mkdir(join(root, "app"))
    await writeFile(join(root, "app/env.ts"), ENV_FILE)
    return await run(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const options = (root: string, rest: Record<string, unknown> = {}) =>
  ({
    srcDir: join(root, "app"),
    serverDir: join(root, "server"),
    layers: [],
    rootDir: root,
    ...rest,
  }) as unknown as ResolvedConfig

test("an env reference that names no app/env.ts entry fails at load, with its path", async () => {
  await withEnvApp(async (root) => {
    const config = options(root, {
      runtimeConfig: { apiSecret: env("API_SECRT"), public: {} },
      storage: { cache: redis({ url: env("REDIS_URL") }) },
    })
    await expect(loadEnv(config, {})).rejects.toThrow(
      [
        'HAMUR_E1244 runtimeConfig.apiSecret reads env "API_SECRT", which app/env.ts does not declare',
        'storage.cache.options.url reads env "REDIS_URL", which app/env.ts does not declare',
      ].join("\n"),
    )
  })
})

test("a public key that reads a private or a static entry fails at load", async () => {
  await withEnvApp(async (root) => {
    const config = options(root, {
      runtimeConfig: { public: { apiBase: env("API_KEY"), flag: env("SHOW_DEBUG"), ok: env("API_BASE") } },
    })
    await expect(loadEnv(config, { SHOW_DEBUG: "on" })).rejects.toThrow(
      [
        'runtimeConfig.public.apiBase reads env "API_KEY", which is private; mark it public: true in app/env.ts or move the key out of public',
        'runtimeConfig.public.flag reads env "SHOW_DEBUG", which is static; read import.meta.env.SHOW_DEBUG',
      ].join("\n"),
    )
  })
})

test("a public key that is not an identifier is still public, at any depth and as a whole subtree", async () => {
  await withEnvApp(async (root) => {
    const config = options(root, {
      runtimeConfig: {
        public: {
          "api-key": env("API_KEY"),
          "2fa": env("API_KEY"),
          "x-group": { inner: env("API_KEY") },
          "y-group": env("API_KEY"),
        },
      },
    })
    const reads = (path: string) =>
      `${path} reads env "API_KEY", which is private; mark it public: true in app/env.ts or move the key out of public`
    await expect(loadEnv(config, {})).rejects.toThrow(
      [
        reads('runtimeConfig.public["api-key"]'),
        reads('runtimeConfig.public["2fa"]'),
        reads('runtimeConfig.public["x-group"].inner'),
        reads('runtimeConfig.public["y-group"]'),
      ].join("\n"),
    )
  })
})

test("a reference that replaces the whole runtimeConfig is checked as public", async () => {
  await withEnvApp(async (root) => {
    const config = options(root, { runtimeConfig: env("API_KEY") })
    await expect(loadEnv(config, {})).rejects.toThrow(
      'runtimeConfig reads env "API_KEY", which is private; mark it public: true in app/env.ts or move the key out of public',
    )
  })
})

test("a reference under app fails, since it is bundled into the client", async () => {
  await withEnvApp(async (root) => {
    const config = options(root, { app: { head: { title: env("API_BASE") } } })
    await expect(loadEnv(config, {})).rejects.toThrow(
      'app.head.title reads env "API_BASE", which is bundled into the client; read the value from runtimeConfig.public',
    )
  })
})

test("env() joined into a route rule's redirect or proxy target loads; an undeclared one, or one joined into another string, fails", async () => {
  await withEnvApp(async (root) => {
    const good = options(root, {
      routeRules: {
        "/docs/**": { proxy: `${env("API_BASE")}/docs/**` },
        "/install": [{ redirect: { to: `${env("API_BASE")}/install.sh`, status: 302 } }],
      },
    })
    const state = await loadEnv(good, { SHOW_DEBUG: "on" })
    expect(envRefErrors(good, state.declarations)).toEqual([])
    const bad = options(root, {
      routeRules: { "/x": { redirect: `${env("NOPE")}/x` } },
      app: { head: { title: `Docs at ${env("API_BASE")}` } },
    })
    expect(envRefErrors(bad, state.declarations)).toEqual([
      expect.stringContaining('routeRules["/x"].redirect reads env "NOPE", which app/env.ts does not declare'),
      expect.stringContaining(
        `app.head.title reads env "API_BASE", which is joined into a string; only a route rule's redirect or proxy target starts with one`,
      ),
    ])
  })
})

test("private references outside public, and public ones inside, load; envRefErrors lists nothing", async () => {
  await withEnvApp(async (root) => {
    const config = options(root, {
      runtimeConfig: { apiSecret: env("API_SECRET"), flag: env("SHOW_DEBUG"), public: { apiBase: env("API_BASE") } },
      routeRules: { "/admin/**": { basicAuth: { username: "a", password: env("API_KEY") } } },
    })
    const state = await loadEnv(config, { SHOW_DEBUG: "on" })
    expect(envRefErrors(config, state.declarations)).toEqual([])
    expect(state.staticValues).toEqual({ SHOW_DEBUG: true })
  })
})

test("readEnvValues reads and validates every entry, static ones included, from the source it is given", async () => {
  await withEnvApp(async (root) => {
    const hamur = { options: options(root), env: await loadEnv(options(root), {}) }
    expect(await readEnvValues(hamur, { API_SECRET: "s", API_KEY: "k", API_BASE: "/api", SHOW_DEBUG: "off" })).toEqual({
      API_SECRET: "s",
      API_KEY: "k",
      API_BASE: "/api",
      SHOW_DEBUG: false,
      RETRIES: 3,
    })
    await expect(readEnvValues(hamur, {})).rejects.toThrow("API_SECRET is required")
    expect(await readEnvValues({ options: options(root), env: undefined }, {})).toEqual({})
  })
})

test("env-names.d.ts gives each entry its name and its schema's output type", async () => {
  await withEnvApp(async (root) => {
    const resolved = options(root, { buildDir: join(root, ".hamur") })
    const text = envNamesDts({ options: resolved, env: await loadEnv(resolved, {}) } as unknown as HamurContext)
    expect(text).toContain(`declare module "hamur" {\n  interface HamurEnv {`)
    expect(text).toContain(
      `    "RETRIES": import("hamur").EnvOutput<typeof import("../../app/env")["default"]["RETRIES"]>;`,
    )
    for (const name of ["API_SECRET", "API_KEY", "API_BASE", "SHOW_DEBUG"]) expect(text).toContain(`"${name}": `)
  })
})

test("a static name the build sets is refused", () => {
  for (const name of ["MODE", "DEV", "PROD", "SSR", "BASE_URL"]) {
    expect(() => entries(`{ ${name}: { public: true, static: true } }`)).toThrow(
      `app/env.ts: HAMUR_E1143 ${name} is set by the build as import.meta.env.${name}`,
    )
  }
  expect(entries("{ MODE: {} }")).toEqual([{ name: "MODE", public: false, static: false, file: "/app/env.ts" }])
})

test("import.meta.env is one object literal of the static values and the build's keys, each key defined too, and import.meta.prerender per side", () => {
  const state: EnvState = { declarations: [], staticValues: { SHOW_DEBUG: false } }
  const server = envDefines(
    { dev: false, mode: "production", app: { baseURL: "/base/" } } as ResolvedConfig,
    state,
    "server",
  )
  const values = { SHOW_DEBUG: false, MODE: "production", DEV: false, PROD: true, SSR: true, BASE_URL: "/base/" }
  expect(JSON.parse(server["import.meta.env"]!)).toEqual(values)
  for (const [name, value] of Object.entries(values))
    expect(server[`import.meta.env.${name}`]).toBe(JSON.stringify(value))
  expect(server["import.meta.prerender"]).toBe("globalThis.__HAMUR_PRERENDER__")
  expect(Object.keys(server)).toHaveLength(Object.keys(values).length + 2)

  const client = envDefines(
    { dev: true, mode: "development", app: { baseURL: "/" } } as ResolvedConfig,
    undefined,
    "client",
  )
  expect(JSON.parse(client["import.meta.env"]!)).toEqual({
    MODE: "development",
    DEV: true,
    PROD: false,
    SSR: false,
    BASE_URL: "/",
  })
  expect(client["import.meta.prerender"]).toBe("false")
})

test(".env.example lists every name in declaration order with kind, default and description", () => {
  const text = envExample(
    entries(`{
  API_KEY: {},
  PORT: { schema: z.coerce.number().int(), default: "3000", description: "Port of the HTTP server" },
  GA_ID: { public: true, schema: z.string().startsWith("G-") },
  SHOW_DEBUG: { public: true, static: true, default: "false" },
}`),
  )
  expect(text).toBe(
    [
      "# string, required",
      "API_KEY=",
      "# z.coerce.number().int() (default 3000). Port of the HTTP server",
      "PORT=",
      '# z.string().startsWith("G-"), public, required',
      "GA_ID=",
      "# string, public, static (default false)",
      "SHOW_DEBUG=",
      "",
    ].join("\n"),
  )
  expect(text.match(/^[A-Z_]+=$/gm)).toEqual(["API_KEY=", "PORT=", "GA_ID=", "SHOW_DEBUG="])
})

test("typegen overwrites a hand-edited .hamur/.env.example, writes no value of the environment, and removes it without declarations", async () => {
  const envFile =
    'import { defineEnv } from "hamur";\nexport default defineEnv({ API_KEY: {}, PORT: { default: "3000" } });\n'
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, "app/env.ts": envFile })
  const previous = process.env.API_KEY
  process.env.API_KEY = "real-secret-value"
  try {
    const target = join(app.root, ".hamur", ".env.example")
    await mkdir(join(app.root, ".hamur"), { recursive: true })
    await writeFile(target, "API_KEY=hand-edited\n")
    await typegen(await createContext({ rootDir: app.root }))
    expect(await Bun.file(target).text()).toBe("# string, required\nAPI_KEY=\n# string (default 3000)\nPORT=\n")
    await rm(join(app.root, "app", "env.ts"))
    await typegen(await createContext({ rootDir: app.root }))
    expect(await Bun.file(target).exists()).toBe(false)
  } finally {
    if (previous === undefined) delete process.env.API_KEY
    else process.env.API_KEY = previous
    await app.cleanup()
  }
})
