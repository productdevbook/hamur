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
