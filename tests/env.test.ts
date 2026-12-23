import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { freePort } from "./utils/ports.ts"
import { track } from "./utils/processes.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const REPO = join(import.meta.dir, "..")
const TIMEOUT = 120_000

const ENV = `import { defineEnv } from "hamur";

type Result<T> = { value: T; issues?: undefined } | { issues: { message: string }[] };
const gaId: { "~standard": { version: 1; vendor: string; validate(value: unknown): Result<string>; types?: { input: string; output: string } } } = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => (typeof value === "string" && value.startsWith("G-") ? { value } : { issues: [{ message: 'must start with "G-"' }] }),
  },
};

export default defineEnv({
  API_KEY: {},
  PORT: {
    schema: (raw: string | undefined) => {
      const port = Number(raw);
      if (!Number.isInteger(port)) throw new Error("must be a number");
      return port;
    },
    default: "3000",
    description: "Port of the HTTP server",
  },
  GA_ID: { public: true, schema: gaId },
  SHOW_DEBUG: { public: true, static: true, schema: (raw: string | undefined) => raw === "true", default: "false" },
});
`

const PAGE = `import { GA_ID } from "#hamur/env/public";
export default () => {
  if (import.meta.env.SHOW_DEBUG) console.log("SHOW_DEBUG_MARKER");
  return "ga:" + GA_ID;
};
`

const SERVER = {
  "server/index.ts": `export { secret } from "./secret.ts";\n`,
  "server/secret.ts": `import { defineHandler } from "hamur/server";
import { API_KEY, PORT, SHOW_DEBUG } from "#hamur/env/private";
export const secret = defineHandler({ route: "/secret", method: "GET", raw: true, handler: () => Response.json({ length: API_KEY.length, port: PORT, debug: SHOW_DEBUG }) });
`,
}

async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
}

/** Builds `app` with `env` set in this process for the build only. */
async function buildWith(app: FakeApp, env: Record<string, string> = {}): Promise<void> {
  const saved = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]))
  Object.assign(process.env, env)
  try {
    const hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    await hamur.hooks.callHook("close")
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

async function start(root: string, env: Record<string, string | undefined>): Promise<{ code: number; output: string }> {
  const child = track(
    Bun.spawn(["bun", join(root, ".output/server/index.mjs")], {
      cwd: root,
      env: { PATH: process.env.PATH, PORT: "0", HOST: "127.0.0.1", ...env },
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  const [stdout, stderr] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  return { code: await child.exited, output: stdout + stderr }
}

describe("a built app with app/env.ts", () => {
  let app: FakeApp
  beforeAll(async () => {
    app = await createApp({ "app/env.ts": ENV, "app/pages/index.ts": PAGE, ...SERVER })
    await buildWith(app, { API_KEY: "topsecret-at-build" })
  }, TIMEOUT)
  afterAll(() => app.cleanup())

  test("started without API_KEY, it exits 1 with every bad name and no stack", async () => {
    const { code, output } = await start(app.root, { GA_ID: "UA-1" })
    expect(code).toBe(1)
    expect(output.trim()).toBe(
      diagnostic(
        "HAMUR_E2004",
        ["Invalid environment variables:", "  API_KEY is required", '  GA_ID must start with "G-" (got "UA-1")'].join(
          "\n",
        ),
      ),
    )
  })

  test("a private value that fails its schema is reported by length, never printed", async () => {
    const { code, output } = await start(app.root, { API_KEY: "k", GA_ID: "G-1", PORT: "x" })
    expect(code).toBe(1)
    expect(output.trim()).toBe(
      diagnostic("HAMUR_E2004", "Invalid environment variables:\n  PORT must be a number (got a value of 1 character)"),
    )
  })

  test(
    "SHOW_DEBUG unset removes the branch from every client chunk; the server reads the values it was started with",
    async () => {
      for (const file of await filesUnder(join(app.root, ".output/public")))
        expect(await readFile(file, "utf8")).not.toContain("SHOW_DEBUG_MARKER")
      const served = await serveOutput(app.root, "bun", { API_KEY: "topsecret-at-start", GA_ID: "G-123" })
      try {
        const html = await (await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })).text()
        expect(html).toContain("ga:G-123")
        expect(html).toContain('<script type="application/json" id="__hamur_env">{"GA_ID":"G-123"}</script>')
        expect(html).not.toContain('"env":')
        expect(html).not.toContain("topsecret")
        expect(await (await fetch(`${served.origin}/secret`)).json()).toEqual({
          length: "topsecret-at-start".length,
          port: Number(new URL(served.origin).port),
          debug: false,
        })
      } finally {
        await served.stop()
      }
      for (const file of await filesUnder(join(app.root, ".output/public"))) {
        const text = await readFile(file, "utf8")
        expect(text, file).not.toContain("topsecret")
        expect(text, file).not.toContain("API_KEY")
      }
    },
    TIMEOUT,
  )

  test(
    "tsc types the env modules from the schemas",
    async () => {
      await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
      await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun")).catch(() => {})
      await app.write(
        "app/types-check.ts",
        `import { API_KEY, PORT } from "#hamur/env/private";
import { GA_ID } from "#hamur/env/public";
export const port: number = PORT;
export const key: string = API_KEY;
export const ga: string = GA_ID;
export const debug: boolean = import.meta.env.SHOW_DEBUG;
`,
      )
      const tsc = async () => {
        const child = Bun.spawn([join(REPO, "node_modules/.bin/tsc"), "-p", join(app.root, ".hamur/tsconfig.json")], {
          cwd: app.root,
          stdout: "pipe",
          stderr: "pipe",
        })
        const output = await new Response(child.stdout).text()
        return { code: await child.exited, output }
      }
      expect(await tsc()).toEqual({ code: 0, output: "" })
      expect(await Bun.file(join(app.root, ".hamur/types/env-vars.d.ts")).text()).toContain(
        "/** Port of the HTTP server */",
      )
      await app.write(
        "app/types-check.ts",
        `import { PORT } from "#hamur/env/private";\nexport const port: string = PORT;\nimport { SHOW_DEBUG } from "#hamur/env/public";\nexport const debug = SHOW_DEBUG;\n`,
      )
      const wrong = await tsc()
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain("Type 'number' is not assignable to type 'string'")
      expect(wrong.output).toContain("SHOW_DEBUG")
    },
    TIMEOUT,
  )
})

const META_PAGE = `const env = import.meta.env;
export default () => {
  if (import.meta.env.DEV) console.log("DEV_ONLY_MARKER");
  return "env:" + [env.MODE, env.PROD, env.SSR, env.BASE_URL, env.X, String(import.meta.env.SECRET), String(import.meta.env.HAMUR_PUBLIC_Y), Object.keys(env).sort().join(",")].join("|");
};
`
const STATIC_X = `import { defineEnv } from "hamur";\nexport default defineEnv({ X: { public: true, static: true } });\n`
const wherePage = (text: string) =>
  `import { read } from "hamur/app";\nconst find = () => (import.meta.prerender ? "prerender" : "live");\nexport const reads = { where: read(find) };\nexport default () => "${text}";\n`

describe("import.meta.env and import.meta.prerender in a built app", () => {
  let app: FakeApp
  beforeAll(async () => {
    app = await createApp(
      {
        "app/pages/index.ts": META_PAGE,
        "app/env.ts": STATIC_X,
        "app/pages/pre.ts": wherePage("pre"),
        "app/pages/live.ts": wherePage("live"),
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", app: { baseURL: "/base/" }, routeRules: { "/pre": { prerender: true } } }));`,
    )
    await buildWith(app, { X: "public-at-build", SECRET: "topsecret", HAMUR_PUBLIC_Y: "no-prefix-reads-me" })
  }, TIMEOUT)
  afterAll(() => app.cleanup())

  test(
    "the server renders the build's values; a key outside the object, a secret or a HAMUR_PUBLIC_ variable included, is undefined",
    async () => {
      const served = await serveOutput(app.root, "bun", {
        SECRET: "topsecret",
        X: "public-at-start",
        HAMUR_PUBLIC_Y: "no-prefix-reads-me",
      })
      try {
        const html = await (await fetch(`${served.origin}/base/`, { headers: { accept: "text/html" } })).text()
        expect(html).toContain(
          "env:production|true|true|/base/|public-at-build|undefined|undefined|BASE_URL,DEV,MODE,PROD,SSR,X",
        )
        const live = await (await fetch(`${served.origin}/base/live`, { headers: { accept: "text/html" } })).text()
        expect(live).toContain(`"where":"live"`)
        expect(live).not.toContain("prerender")
      } finally {
        await served.stop()
      }
    },
    TIMEOUT,
  )

  test("the prerendered page's read saw import.meta.prerender", async () => {
    expect(await readFile(join(app.root, ".output/public/pre/index.html"), "utf8")).toContain(`"where":"prerender"`)
  })

  test(".output/public holds the client's values, no import.meta.env, no DEV branch and no undeclared variable", async () => {
    const texts = await Promise.all(
      (await filesUnder(join(app.root, ".output/public"))).map(
        async (file) => [file, await readFile(file, "utf8")] as const,
      ),
    )
    for (const [file, text] of texts) {
      expect(text, file).not.toContain("import.meta.env")
      expect(text, file).not.toContain("topsecret")
      expect(text, file).not.toContain("no-prefix-reads-me")
      expect(text, file).not.toContain("DEV_ONLY_MARKER")
    }
    expect(
      texts.some(
        ([, text]) => text.includes("public-at-build") && text.includes("/base/") && text.includes("production"),
      ),
    ).toBe(true)
  })

  test(
    "tsc types the known keys of import.meta.env and import.meta.prerender",
    async () => {
      await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
      await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun")).catch(() => {})
      const tsc = async () => {
        const child = Bun.spawn([join(REPO, "node_modules/.bin/tsc"), "-p", join(app.root, ".hamur/tsconfig.json")], {
          cwd: app.root,
          stdout: "pipe",
          stderr: "pipe",
        })
        const output = await new Response(child.stdout).text()
        return { code: await child.exited, output }
      }
      await app.write(
        "app/types-check.ts",
        `export const dev: boolean = import.meta.env.DEV;
export const prod: boolean = import.meta.env.PROD;
export const ssr: boolean = import.meta.env.SSR;
export const mode: string = import.meta.env.MODE;
export const base: string = import.meta.env.BASE_URL;
export const prerender: boolean | undefined = import.meta.prerender;
export const x: string = import.meta.env.X;
`,
      )
      expect(await tsc()).toEqual({ code: 0, output: "" })
      await app.write(
        "app/types-check.ts",
        `export const n: number = import.meta.env.MODE;\nexport const p: true = import.meta.prerender;\n`,
      )
      const wrong = await tsc()
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain("Type 'string' is not assignable to type 'number'")
      expect(wrong.output).toContain("Type 'boolean | undefined' is not assignable to type 'true'")
    },
    TIMEOUT,
  )
})

describe("import.meta.env under hamur dev", () => {
  test(
    "the SSR bundle and the client bundle get MODE development and DEV true; an undeclared variable reaches neither",
    async () => {
      const root = await mkdtemp(join(tmpdir(), "hamur-meta-env-"))
      try {
        await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
        await writeFile(
          join(root, "app/pages/meta.ts"),
          `export default function Meta(): string {
  const env = import.meta.env;
  return "<main>META_PAGE_MARKER " + [env.MODE, env.DEV, env.PROD, env.SSR, env.BASE_URL, env.X, String(import.meta.env.SECRET), String(import.meta.prerender)].join("|") + "</main>";
}
`,
        )
        await writeFile(join(root, "app/env.ts"), STATIC_X)
        await linkPackages(root)
        const port = freePort()
        const child = track(
          Bun.spawn(
            [process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "dev", root, "--port", String(port)],
            {
              cwd: root,
              env: { ...process.env, X: "public-in-dev", SECRET: "topsecret" },
              stdin: "ignore",
              stdout: "pipe",
              stderr: "pipe",
            },
          ),
        )
        let output = ""
        const decoder = new TextDecoder()
        for (const stream of [child.stdout, child.stderr]) {
          void (async () => {
            for await (const chunk of stream) output += decoder.decode(chunk)
          })()
        }
        try {
          const deadline = Date.now() + 60_000
          while (!/Local: \S+/.test(output) && Date.now() < deadline) await Bun.sleep(100)
          const base = output.match(/Local: (\S+?)\/?\n/)?.[1]
          if (!base) throw new Error(`hamur dev did not start:\n${output}`)
          const html = await (await fetch(`${base}/meta`, { headers: { accept: "text/html" } })).text()
          expect(html).toContain("META_PAGE_MARKER development|true|false|true|/|public-in-dev|undefined|undefined")
          const { source } = await clientBundle(base, "META_PAGE_MARKER")
          expect(source).toContain('"development"')
          expect(source).toContain("public-in-dev")
          expect(source).not.toContain("import.meta.env")
          expect(source).not.toContain("topsecret")
        } finally {
          await stopProcess(child)
        }
      } finally {
        await rm(root, { recursive: true, force: true })
      }
    },
    TIMEOUT,
  )
})

describe("build-time checks", () => {
  test(
    "SHOW_DEBUG set to true at build keeps the branch",
    async () => {
      const app = await createApp({ "app/env.ts": ENV, "app/pages/index.ts": PAGE })
      try {
        await buildWith(app, { SHOW_DEBUG: "true" })
        const texts = await Promise.all(
          (await filesUnder(join(app.root, ".output/public"))).map((file) => readFile(file, "utf8")),
        )
        expect(texts.some((text) => text.includes("SHOW_DEBUG_MARKER"))).toBe(true)
      } finally {
        await app.cleanup()
      }
    },
    TIMEOUT,
  )

  test(
    "an invalid static value stops the build",
    async () => {
      const app = await createApp({
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ MODE_X: { public: true, static: true, schema: (raw: string | undefined) => { if (raw !== "a") throw new Error("must be a"); return raw; } } });\n`,
        "app/pages/index.ts": `export default () => "x";\n`,
      })
      try {
        await expect(createContext({ rootDir: app.root })).rejects.toThrow(
          "Invalid environment variables:\n  MODE_X is required",
        )
      } finally {
        await app.cleanup()
      }
    },
    TIMEOUT,
  )

  test(
    "a prerendered route validates with the build's env and fails the build with a thrown error, not an exit",
    async () => {
      const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/": { prerender: true } } }));`
      const failing = await createApp({ "app/env.ts": ENV, "app/pages/index.ts": PAGE }, config)
      // Another app: Bun keeps a module whose evaluation threw, and the rebuilt chunk would have the same URL.
      const passing = await createApp({ "app/env.ts": ENV, "app/pages/index.ts": PAGE }, config)
      try {
        const hamur = await createContext({ rootDir: failing.root })
        await expect(build(hamur)).rejects.toThrow(
          "Prerendering runs the server with the build's environment.\nInvalid environment variables:\n  API_KEY is required\n  GA_ID is required",
        )
        await buildWith(passing, { API_KEY: "k", GA_ID: "G-build" })
        expect(await readFile(join(passing.root, ".output/public/index.html"), "utf8")).toContain(
          'id="__hamur_env">{"GA_ID":"G-build"}',
        )
      } finally {
        await failing.cleanup()
        await passing.cleanup()
      }
    },
    TIMEOUT,
  )

  test(
    "importing #hamur/env/private from client code fails naming the importer and line",
    async () => {
      const app = await createApp({
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ API_KEY: {} });\n`,
        "app/pages/index.ts": `// page\nimport { API_KEY } from "#hamur/env/private";\nexport default () => API_KEY;\n`,
      })
      try {
        const hamur = await createContext({ rootDir: app.root })
        await expect(build(hamur)).rejects.toThrow(
          `app/pages/index.ts:2:25: HAMUR_E1372 "#hamur/env/private" is server-only; read a public variable from "#hamur/env/public"`,
        )
      } finally {
        await app.cleanup()
      }
    },
    TIMEOUT,
  )

  test(
    "importing a static name from #hamur/env/public fails with the import.meta.env form",
    async () => {
      const app = await createApp({
        "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ SHOW_DEBUG: { public: true, static: true, default: "1" } });\n`,
        "app/pages/index.ts": `import { SHOW_DEBUG } from "#hamur/env/public";\nexport default () => SHOW_DEBUG;\n`,
      })
      try {
        const hamur = await createContext({ rootDir: app.root })
        await expect(build(hamur)).rejects.toThrow("app/env.ts: SHOW_DEBUG is static; read import.meta.env.SHOW_DEBUG")
      } finally {
        await app.cleanup()
      }
    },
    TIMEOUT,
  )
})

const REF_ENV = `import { defineEnv } from "hamur";
export default defineEnv({ API_SECRET: {}, API_BASE: { public: true }, DB_URL: { default: "postgres://local" } });
`
const REF_CONFIG = `import { env } from "hamur";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  preset: "bun",
  runtimeConfig: { apiSecret: env("API_SECRET"), plain: "base", public: { apiBase: env("API_BASE") } },
  routeRules: { "/pre": { prerender: true } },
}));
`
const REF_FILES = {
  "app/env.ts": REF_ENV,
  "app/pages/index.ts": `export default () => "<h1>home</h1>";\n`,
  "app/pages/pre.ts": `export default () => "<h1>pre</h1>";\n`,
  "/api/config": `import { useRuntimeConfig } from "hamur/server";\nexport default (event) => useRuntimeConfig(event);\n`,
}
const BUILD_SECRET = "secret-of-the-build-1943"

const START_SECRET = "secret-at-start-1943"

describe("#1943 · env references in runtimeConfig", () => {
  let app: FakeApp
  let nodeApp: FakeApp
  beforeAll(async () => {
    app = await createApp(REF_FILES, REF_CONFIG)
    await buildWith(app, { API_SECRET: BUILD_SECRET, API_BASE: "https://api.build.example" })
    nodeApp = await createApp(REF_FILES, REF_CONFIG.replace(`preset: "bun"`, `preset: "node"`))
    await buildWith(nodeApp, { API_SECRET: BUILD_SECRET, API_BASE: "https://api.build.example" })
  }, TIMEOUT)
  afterAll(async () => {
    await app.cleanup()
    await nodeApp.cleanup()
  })

  for (const runtime of ["bun", "node"] as const) {
    test(
      `${runtime}: env("API_SECRET") resolves at server start; HAMUR_API_SECRET and HAMUR_PLAIN change nothing; the document holds the public value only`,
      async () => {
        const served = await serveOutput((runtime === "bun" ? app : nodeApp).root, runtime, {
          API_SECRET: START_SECRET,
          API_BASE: "https://api.start.example",
          HAMUR_API_SECRET: "hamur-prefixed-1943",
          HAMUR_PLAIN: "hamur-prefixed-1943",
        })
        try {
          expect(await (await fetch(`${served.origin}/api/config`)).json()).toEqual({
            apiSecret: START_SECRET,
            plain: "base",
            public: { apiBase: "https://api.start.example" },
          })
          const html = await (await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })).text()
          expect(html).toContain("https://api.start.example")
          for (const secret of [START_SECRET, BUILD_SECRET, "hamur-prefixed-1943"]) expect(html).not.toContain(secret)
        } finally {
          await served.stop()
        }
      },
      TIMEOUT,
    )
  }

  test("no private value, of the build or of the start, is in .output/public or in the server bundle", async () => {
    for (const dir of [".output/public", ".output/server"].flatMap((dir) => [
      join(app.root, dir),
      join(nodeApp.root, dir),
    ])) {
      for (const file of await filesUnder(dir)) {
        const text = await readFile(file, "utf8")
        expect(text, file).not.toContain(BUILD_SECRET)
        expect(text, file).not.toContain(START_SECRET)
      }
    }
  })

  test(
    "a public key that reads a private entry fails the build; a misspelt name fails with its path",
    async () => {
      for (const [config, message] of [
        [
          REF_CONFIG.replace(`apiBase: env("API_BASE")`, `apiBase: env("API_SECRET")`),
          'runtimeConfig.public.apiBase reads env "API_SECRET", which is private; mark it public: true in app/env.ts or move the key out of public',
        ],
        [
          REF_CONFIG.replace(`env("API_SECRET")`, `env("API_SECRT")`),
          'runtimeConfig.apiSecret reads env "API_SECRT", which app/env.ts does not declare',
        ],
      ]) {
        const broken = await createApp(REF_FILES, config)
        try {
          await expect(buildWith(broken, { API_SECRET: BUILD_SECRET })).rejects.toThrow(message)
        } finally {
          await broken.cleanup()
        }
      }
    },
    TIMEOUT,
  )

  test(
    "tsc takes a declared name and gives env() the entry's value type; a misspelt name is a type error",
    async () => {
      await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
      await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun")).catch(() => {})
      const tsc = async () => {
        const child = Bun.spawn(
          [join(REPO, "node_modules/.bin/tsc"), "-p", join(app.root, ".hamur/tsconfig.node.json")],
          {
            cwd: app.root,
            stdout: "pipe",
            stderr: "pipe",
          },
        )
        const output = await new Response(child.stdout).text()
        return { code: await child.exited, output }
      }
      const original = await readFile(join(app.root, "hamur.config.ts"), "utf8")
      try {
        await app.write(
          "hamur.config.ts",
          `${original}\nexport const typed: import("hamur").EnvRef<string> = env("DB_URL");\n`,
        )
        expect(await tsc()).toEqual({ code: 0, output: "" })
        await app.write("hamur.config.ts", `${original}\nexport const wrong = env("API_SECRT");\n`)
        const wrong = await tsc()
        expect(wrong.code).not.toBe(0)
        expect(wrong.output).toContain(`Argument of type '"API_SECRT"' is not assignable to parameter of type`)
      } finally {
        await app.write("hamur.config.ts", original)
      }
    },
    TIMEOUT,
  )
})
