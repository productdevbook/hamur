import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { run, type Io } from "../packages/hamur/src/cli/index.ts"

const made: string[] = []

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

async function hamur(...args: string[]): Promise<{ code: number; out: string[]; err: string[] }> {
  const out: string[] = []
  const err: string[] = []
  const io: Io = { out: (line) => out.push(line), err: (line) => err.push(line) }
  return { code: await run(args, io), out, err }
}

async function tree(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-upgrade-fix-"))
  made.push(dir)
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

const APP = {
  "package.json": '{ "name": "a", "dependencies": { "@hamur/adapter-react": "^1.0.0", "hamur": "^1.0.0" } }\n',
  "app/pages/index.tsx":
    'import { createError } from "hamur/app";\nexport const a = createError({ statusCode: 404 } as never);\n',
}

test("--fix finds no deprecated API while the deprecations table is empty, and rewrites nothing", async () => {
  const dir = await tree(APP)
  expect(await hamur("upgrade", dir, "--fix")).toEqual({ code: 0, out: ["No deprecated API in use"], err: [] })
  expect(await readFile(join(dir, "app/pages/index.tsx"), "utf8")).toBe(APP["app/pages/index.tsx"])
})

const LOADS = {
  "package.json": APP["package.json"],
  "app/pages/me.load.ts": 'import { getUser } from "#server"\n\nexport const load = () => getUser()\n',
  "app/pages/me.tsx":
    'import { useData } from "@hamur/adapter-react"\n\nexport default function Me() {\n  const user = useData()\n  return <p>{user.name}</p>\n}\n',
  "app/pages/slow.load.ts":
    "export async function load() {\n  await new Promise((resolve) => setTimeout(resolve, 10))\n  return { ready: true }\n}\n",
  "app/pages/slow.tsx":
    'import { useData } from "@hamur/adapter-react"\n\nexport default function Slow() {\n  const { ready } = useData()\n  return <p>{String(ready)}</p>\n}\n',
  "app/pages/fixed.load.ts": 'export const load = () => ({ title: "Fixed" })\n',
  "app/pages/fixed.tsx": "export default function Fixed() {\n  return <h1>Fixed</h1>\n}\n",
  "server/index.ts": 'export { getUser } from "./user.ts"\n',
  "server/user.ts":
    'import { defineHandler } from "hamur/server"\n\nexport const getUser = defineHandler({ method: "GET", handler: () => ({ name: "Ada" }) })\n',
}
const CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/index.ts"))
const FIXED_LEFT =
  "app/pages/fixed.load.ts:1 load-file: it returns constants or values of the URL; write them in the component"

test("--fix --dry-run shows how a load file moves and writes nothing", async () => {
  const dir = await tree(LOADS)
  const { code, out } = await hamur("upgrade", dir, "--fix", "--dry-run")
  const text = out.join("\n")
  expect(code).toBe(0)
  expect(text).toContain("+export const reads = { user: read(getUser) }")
  expect(text).toContain("server/pages/slow.ts:1 load-file: would be written, check it: its body is a handler now")
  expect(text).toContain(FIXED_LEFT)
  for (const [path, before] of Object.entries(LOADS)) expect(await readFile(join(dir, path), "utf8")).toBe(before)
  expect(await Bun.file(join(dir, "server/pages/slow.ts")).exists()).toBe(false)
})

test("--fix moves the load files it can, lists the others, and a second run changes nothing", async () => {
  const dir = await tree(LOADS)
  const { code, out } = await hamur("upgrade", dir, "--fix")
  const text = out.join("\n")
  expect(code).toBe(0)
  expect(text).toContain("server/pages/slow.ts:1 load-file: written, check it: its body is a handler now")
  expect(text).toContain(FIXED_LEFT)
  expect(await readFile(join(dir, "app/pages/me.tsx"), "utf8")).toContain("const { user } = useData(reads)")
  expect(await readFile(join(dir, "server/index.ts"), "utf8")).toBe(
    'export { getUser } from "./user.ts"\nexport { loadSlow } from "./pages/slow.ts"\n',
  )
  for (const path of ["app/pages/me.load.ts", "app/pages/slow.load.ts"])
    expect(await Bun.file(join(dir, path)).exists()).toBe(false)
  expect(await Bun.file(join(dir, "app/pages/fixed.load.ts")).exists()).toBe(true)

  const page = await readFile(join(dir, "app/pages/me.tsx"), "utf8")
  const again = await hamur("upgrade", dir, "--fix")
  expect(again.code).toBe(0)
  expect(again.out.join("\n")).toContain(FIXED_LEFT)
  expect(again.out.join("\n")).not.toContain("written, check it")
  expect(await readFile(join(dir, "app/pages/me.tsx"), "utf8")).toBe(page)
})

test("--fix reads app.scripts, the layers and the importers outside app/ from the app", async () => {
  const dir = await tree({
    ...LOADS,
    "hamur.config.ts": `import base from "./layers/base/hamur.config.ts"\nimport { defineConfig } from ${CONFIG}\nexport default defineConfig(() => ({ use: [base()], app: { scripts: false } }))\n`,
    "layers/base/hamur.config.ts": `import { defineConfig } from ${CONFIG}\nexport default defineConfig(() => ({}))\n`,
    "layers/base/app/pages/old.load.ts": LOADS["app/pages/me.load.ts"],
    "test/me.test.ts": 'import { load } from "../app/pages/me.load.ts"\n\nload()\n',
  })
  const { code, out } = await hamur("upgrade", dir, "--fix")
  expect(code).toBe(0)
  expect(out).toEqual([
    "  app/pages/fixed.load.ts:1 load-file: it returns constants or values of the URL; write them in the component",
    "  app/pages/me.load.ts:1 load-file: test/me.test.ts imports it",
    "  app/pages/slow.load.ts:1 load-file: its load ran on the server alone, and a handler of its body would have an address anyone can call; write it by hand",
    "  layers/base/app/pages/old.load.ts:1 load-file: it is in a layer; run hamur upgrade --fix in the folder of the layer",
  ])
  expect(await Bun.file(join(dir, "app/pages/me.load.ts")).exists()).toBe(true)
})

const REDIRECT = {
  "package.json": APP["package.json"],
  "app/pages/old.load.ts":
    'import { redirect } from "hamur/app"\n\nexport const load = () => {\n  throw redirect("/new")\n}\n',
  "app/pages/old.tsx": "export default function Old() {\n  return <h1>Old</h1>\n}\n",
  "server/index.ts": LOADS["server/index.ts"],
  "server/user.ts": LOADS["server/user.ts"],
}

test("--fix writes a redirect as meta.redirect, and as a handler below an app.baseURL", async () => {
  const plain = await tree(REDIRECT)
  expect((await hamur("upgrade", plain, "--fix")).code).toBe(0)
  expect(await readFile(join(plain, "app/pages/old.tsx"), "utf8")).toContain(
    'export const meta = { redirect: { to: "/new", status: 302 } }',
  )

  const based = await tree({
    ...REDIRECT,
    "hamur.config.ts": `import { defineConfig } from ${CONFIG}\nexport default defineConfig(() => ({ app: { baseURL: "/shop/" } }))\n`,
  })
  expect((await hamur("upgrade", based, "--fix")).code).toBe(0)
  expect(await readFile(join(based, "app/pages/old.tsx"), "utf8")).not.toContain("redirect")
  expect(await readFile(join(based, "server/pages/old.ts"), "utf8")).toContain('throw redirect("/new")')
})

test("--fix leaves a redirect when the config cannot be read, and says why", async () => {
  const dir = await tree({ ...REDIRECT, "hamur.config.ts": 'throw new Error("no config")\n' })
  const { code, out } = await hamur("upgrade", dir, "--fix")
  expect(code).toBe(0)
  expect(out).toEqual([
    "  app/pages/old.load.ts:3 load-file: the config was not read, so what stands before a handler of it is not known; write it by hand",
  ])
  for (const path of ["app/pages/old.load.ts", "app/pages/old.tsx"] as const)
    expect(await readFile(join(dir, path), "utf8")).toBe(REDIRECT[path])
})

test("--fix with --to, --major or --no-install, and --force without --fix, fail with exit 2 and write nothing", async () => {
  const dir = await tree(APP)
  for (const flag of [["--to", "1.2.0"], ["--major"], ["--no-install"]]) {
    const { code, err } = await hamur("upgrade", dir, "--fix", ...flag)
    expect(code).toBe(2)
    expect(err[0]).toStartWith(
      "error: HAMUR_E0214 --fix cannot be combined with --to, --major or --no-install; run hamur upgrade, then hamur upgrade --fix\n",
    )
  }
  const forced = await hamur("upgrade", dir, "--force")
  expect(forced.code).toBe(2)
  expect(forced.err[0]).toStartWith("error: HAMUR_E0216 --force needs --fix\n")
})
