import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, type FakeApp } from "./utils/app.ts"
import { track } from "./utils/processes.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const TIMEOUT = 120_000

const CONFIG = `import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "cloudflare",
  runtimeConfig: { apiSecret: env("API_SECRET"), apiUrl: env("API_URL"), public: { site: env("SITE") } },
}));
`

const SERVER = {
  "server/config.ts": `import { defineHandler, useRuntimeConfig } from "hamur/server";
import { API_KEY } from "#hamur/env/private";

let atSetup: unknown;

export const config = defineHandler({ route: "/config", method: "GET", raw: true, handler: () => Response.json({ atSetup, apiKey: API_KEY }) });

export const readConfig = () => {
  atSetup = useRuntimeConfig();
};
`,
  "server/index.ts": `import { defineServer } from "hamur/server";
import { readConfig } from "./config.ts";

export { config } from "./config.ts";
export default defineServer({ plugins: [readConfig] });
`,
}

const ENV = `import { defineEnv } from "hamur";
export default defineEnv({ API_KEY: {}, API_SECRET: { default: "" }, API_URL: { default: "" }, SITE: { public: true, default: "" } });
`

/** Imports the built worker in a fresh Bun process; with `platform`, a `cloudflare:workers` module whose `env` it is is registered first; `request` is the env each fetch gets. */
const RUNNER = `const [entry, platform, request] = process.argv.slice(2);
const requestEnv = request ? JSON.parse(request) : undefined;
if (platform) {
  const env = JSON.parse(platform);
  Bun.plugin({ setup: (build) => void build.module("cloudflare:workers", () => ({ exports: { env }, loader: "object" })) });
}
try {
  const worker = (await import(entry)).default;
  const response = await worker.fetch(new Request("http://localhost/config"), requestEnv);
  const page = await (await worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), requestEnv)).text();
  console.log(JSON.stringify({ status: response.status, body: await response.json(), pageSite: page.match(/https:\\/\\/[a-z-]*/)?.[0] ?? null }));
} catch (error) {
  console.log(JSON.stringify({ error: error.message }));
}
`

async function run(
  app: FakeApp,
  platform: Record<string, unknown> | undefined,
  env: Record<string, string> = {},
  request?: Record<string, unknown>,
): Promise<{ result: Record<string, unknown>; stderr: string }> {
  const args = [
    "bun",
    join(app.root, "runner.mjs"),
    join(app.root, ".output/server/index.mjs"),
    platform ? JSON.stringify(platform) : "",
    request ? JSON.stringify(request) : "",
  ]
  const child = track(
    Bun.spawn(args, { cwd: app.root, env: { PATH: process.env.PATH, ...env }, stdout: "pipe", stderr: "pipe" }),
  )
  const [stdout, stderr] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  await child.exited
  return { result: JSON.parse(stdout.trim().split("\n").at(-1)!), stderr }
}

describe("#1943 · the cloudflare entry resolves the env references at module load", () => {
  let app: FakeApp
  beforeAll(async () => {
    app = await createApp(
      { ...SERVER, "app/env.ts": ENV, "app/pages/index.ts": `export default () => "home";\n`, "runner.mjs": RUNNER },
      CONFIG,
    )
    const hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    await hamur.hooks.callHook("close")
  }, TIMEOUT)
  afterAll(() => app.cleanup())

  test(
    "a plugin's setup sees each env(\"NAME\") read from cloudflare:workers' env, HAMUR_API_SECRET changes nothing, and defineEnv reads it too",
    async () => {
      const { result, stderr } = await run(app, {
        API_SECRET: "from-load",
        HAMUR_API_SECRET: "ignored",
        API_URL: "x/v1",
        SITE: "https://x",
        API_KEY: "k",
        KV: { binding: true },
      })
      expect(result).toEqual({
        status: 200,
        body: { atSetup: { apiSecret: "from-load", apiUrl: "x/v1", public: { site: "https://x" } }, apiKey: "k" },
        pageSite: "https://x",
      })
      expect(stderr).toBe("")
    },
    TIMEOUT,
  )

  test(
    "an invalid variable in the platform env stops the worker at load",
    async () => {
      const { result } = await run(app, {}, { API_KEY: "from-process" })
      expect(result).toEqual({
        error: diagnostic("HAMUR_E2004", "Invalid environment variables:\n  API_KEY is required"),
      })
    },
    TIMEOUT,
  )

  test(
    "without the module, process.env stays the source",
    async () => {
      const { result } = await run(app, undefined, {
        API_KEY: "p",
        API_SECRET: "from-process",
        API_URL: "h/v1",
        SITE: "https://h",
      })
      expect(result).toEqual({
        status: 200,
        body: { atSetup: { apiSecret: "from-process", apiUrl: "h/v1", public: { site: "https://h" } }, apiKey: "p" },
        pageSite: "https://h",
      })
    },
    TIMEOUT,
  )

  test(
    "without the module, the first request's env resolves the references over process.env",
    async () => {
      const { result, stderr } = await run(
        app,
        undefined,
        { API_KEY: "p", API_SECRET: "from-process", API_URL: "h/v1", SITE: "https://h" },
        { API_SECRET: "from-request", HAMUR_API_URL: "ignored", SITE: "https://r", KV: { binding: true } },
      )
      expect(result).toMatchObject({
        status: 200,
        body: { atSetup: { apiSecret: "from-request", apiUrl: "h/v1", public: { site: "https://r" } }, apiKey: "p" },
      })
      expect(stderr).toBe("")
    },
    TIMEOUT,
  )
})

describe("#1943 · env references in a static build", () => {
  test(
    "static output and the SPA shell keep the public value read from the build's env",
    async () => {
      const config = `import { env } from "hamur";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", runtimeConfig: { public: { site: env("BUILD_SITE") } } }));\n`
      const app = await createApp(
        {
          "app/pages/index.ts": `export default () => "home";\n`,
          "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ BUILD_SITE: { public: true } });\n`,
        },
        config,
      )
      process.env.BUILD_SITE = "https://build-host"
      try {
        const hamur = await createContext({ rootDir: app.root })
        await build(hamur)
        await hamur.hooks.callHook("close")
        for (const file of ["index.html", "200.html"])
          expect(await Bun.file(join(app.root, ".output/public", file)).text(), file).toContain("https://build-host")
      } finally {
        delete process.env.BUILD_SITE
        await app.cleanup()
      }
    },
    TIMEOUT,
  )
})
