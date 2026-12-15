import { afterAll, beforeAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const TIMEOUT = 300_000

const HANDLER = `import { defineHandler, useRuntimeConfig } from "hamur/server";

export const getApiRc = defineHandler({
  route: "/api/rc",
  method: "GET",
  raw: true,
  handler() {
    const { secret, other, named, shell, cwdOnly, public: open } = useRuntimeConfig();
    return { secret, other, named, shell, cwdOnly, apiBase: open.apiBase };
  },
});
`

const CONFIG =
  'runtimeConfig: { secret: env("APP_SECRET"), other: env("APP_OTHER"), named: env("APP_NAMED"), shell: env("APP_SHELL"), cwdOnly: env("APP_CWD_ONLY"), public: { apiBase: "/api", site: "Conformance", theme: "dark" } },'

const ENV = `import { defineEnv } from "hamur";
export default defineEnv({
  APP_SECRET: { default: "base" },
  APP_OTHER: { default: "base-other" },
  APP_NAMED: { default: "" },
  APP_SHELL: { default: "" },
  APP_CWD_ONLY: { default: "" },
});
`

interface Expected {
  secret: string
  other: string
  named: string
  shell: string
  cwdOnly: string
  apiBase: string
}

const DEFAULTS: Expected = {
  secret: "from-test",
  other: "env-only",
  named: "",
  shell: "from-shell",
  cwdOnly: "cwd-only",
  apiBase: "/api",
}

let root = ""

beforeAll(async () => {
  root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-dotenv-")))
  await cp(join(FIXTURES, "conformance-html"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  await writeFile(join(root, "server/api/rc.ts"), HANDLER)
  const door = await readFile(join(root, "server/index.ts"), "utf8")
  await writeFile(join(root, "server/index.ts"), `${door}export { getApiRc } from "./api/rc.ts";\n`)
  const config = await readFile(join(root, "hamur.config.ts"), "utf8")
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { env } from "hamur";\n${config.replace('runtimeConfig: { public: { site: "Conformance", theme: "dark" } },', CONFIG)}`,
  )
  await writeFile(join(root, "app/env.ts"), ENV)
  await writeFile(join(root, ".env"), "APP_SECRET=from-env\nAPP_OTHER=env-only\nAPP_SHELL=from-env\n")
  await writeFile(join(root, ".env.test"), "APP_SECRET=from-test\nAPP_SHELL=from-test\n")
  await writeFile(join(root, ".env.staging"), "APP_SECRET=from-staging\n")
  await writeFile(join(root, "extra.env"), "APP_NAMED=from-file\n")
  await mkdir(join(root, "cwd"), { recursive: true })
  await writeFile(join(root, "cwd/.env"), "APP_SECRET=from-cwd\nAPP_CWD_ONLY=cwd-only\n")
}, TIMEOUT)

afterAll(() => rm(root, { recursive: true, force: true }))

async function run(options: string, expected: Expected, extra = ""): Promise<void> {
  const file = "case-" + Math.random().toString(36).slice(2) + ".test.ts"
  const source =
    'import { expect, test } from "bun:test";\n' +
    'import { $fetch, setup } from "hamur/test";\n\n' +
    "setup({ rootDir: process.env.HAMUR_TEST_ROOT!, " +
    options +
    " });\n\n" +
    'test("the built server reads the test dotenv values", async () => {\n' +
    '  expect(await $fetch("/api/rc")).toEqual(' +
    JSON.stringify(expected) +
    ");\n" +
    extra +
    "});\n"
  await writeFile(join(root, "cwd", file), source)
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root, APP_SHELL: "from-shell" }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  delete env.APP_SECRET
  delete env.APP_OTHER
  delete env.APP_NAMED
  delete env.APP_CWD_ONLY
  const child = track(
    Bun.spawn([process.execPath, "test", "./" + file], { cwd: join(root, "cwd"), env, stdout: "pipe", stderr: "pipe" }),
  )
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  expect({ code, output: stdout + "\n" + stderr }).toMatchObject({ code: 0 })
}

const parentUntouched =
  '  expect(process.env.APP_SECRET).toBe("from-cwd");\n' + "  expect(process.env.APP_OTHER).toBeUndefined();\n"
const inProcess =
  '  expect(process.env.APP_SECRET).toBe("from-test");\n' + '  expect(process.env.APP_OTHER).toBe("env-only");\n'

test(
  ".env.test of rootDir wins over its .env and the cwd's, a shell value wins over every file (in process)",
  () => run("", DEFAULTS, inProcess),
  TIMEOUT,
)

test(
  "the same with a bun child server, and the test process keeps its own env",
  () => run('server: "bun"', DEFAULTS, parentUntouched),
  TIMEOUT,
)

test(
  "dotenv false removes the values Bun took from the cwd and reads no file of rootDir",
  async () => {
    const none: Expected = {
      secret: "base",
      other: "base-other",
      named: "",
      shell: "from-shell",
      cwdOnly: "",
      apiBase: "/api",
    }
    await run("dotenv: false", none)
    await run('dotenv: false, server: "bun"', none)
  },
  TIMEOUT,
)

test(
  "a named dotenv file adds its values after the test files",
  async () => {
    const named: Expected = { ...DEFAULTS, named: "from-file" }
    await run('dotenv: "extra.env"', named)
    await run('dotenv: "extra.env", server: "bun"', named)
  },
  TIMEOUT,
)

test(
  "mode adds .env.<mode> over the test files",
  async () => {
    const staging: Expected = { ...DEFAULTS, secret: "from-staging" }
    await run('mode: "staging"', staging)
    await run('mode: "staging", server: "bun"', staging)
  },
  TIMEOUT,
)

test(
  "env is applied last and overrides reaches useRuntimeConfig().public",
  async () => {
    const set: Expected = { ...DEFAULTS, secret: "from-option", apiBase: "http://x" }
    const options =
      'env: { APP_SECRET: "from-option" }, overrides: { runtimeConfig: { public: { apiBase: "http://x" } } }'
    await run(options, set)
    await run(options + ', server: "bun"', set)
  },
  TIMEOUT,
)
