import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"
import { linkTooling } from "../../utils/starter.ts"

const CLI = join(import.meta.dir, "../../../packages/hamur/bin/hamur.ts")
let dir: string
let root: string

async function run(...args: string[]) {
  const proc = Bun.spawn([process.execPath, CLI, ...args, root], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-db-queries-"))
  root = join(dir, "app")
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.hamur|\.data)$|\.test\.ts$/.test(source),
  })
  await linkPackages(dir)
  await linkTooling(dir, "html")
})

afterAll(() => rm(dir, { recursive: true, force: true }))

const lines = Bun.file(join(import.meta.dir, "server/queries.ts"))
  .text()
  .then((text) => text.split("\n"))

async function place(name: string): Promise<string> {
  const all = await lines
  const at = all.findIndex((line) => line.includes(`export const ${name} =`))
  const line = all.slice(at).findIndex((text) => /\.(sql|first)</.test(text)) + at
  return `server/queries.ts:${line + 1}:${all[line]!.search(/\.(sql|first)</) + 2}`
}

test("typegen writes queries.check.ts with a check for each query it reads and a line for each it skips", async () => {
  const typegen = await run("typegen")
  expect(typegen.code, typegen.stdout).toBe(0)
  const text = await Bun.file(join(root, ".hamur/types/queries.check.ts")).text()
  expect(text.split("\n")[0]).toBe("// 10 queries checked, 2 skipped")
  expect(text).toContain(
    `// ${await place("everything")}\ncheck<Row<"todos">, { id: number; title: string; done: number; note: string | null }>()`,
  )
  expect(text).toContain(
    `// ${await place("labelled")}\ncheck<{ id: number; label: string | null }, { id: number; label: string | null }>()`,
  )
  expect(text).toContain(`check<Row<"events", "analytics">, { id: string; kind: string; at: Date }>()`)
  expect(text).toContain(`check<{ n: number; total: number }, { n: number }, true>()`)
  expect(text).toContain(`// skipped ${await place("subquery")}: a subquery in the from clause`)
  expect(text).toContain(
    `// skipped ${await place("unknownTable")}: table events is not in the migrations typegen reads`,
  )
})

test("hamur typecheck reports each named row the query contradicts at the call, as a warning, and exits 0", async () => {
  const result = await run("typecheck", "--format", "json")
  expect(result.code, result.stdout).toBe(0)
  const document = JSON.parse(result.stdout) as {
    counts: { errors: number; warnings: number }
    diagnostics: Array<{ severity: string; code: string; file: string; line: number; column: number; message: string }>
  }
  expect(document.counts).toEqual({ errors: 0, warnings: 4 })
  const found = document.diagnostics.map(
    ({ severity, code, file, line, column, message }) => `${severity} ${code} ${file}:${line}:${column} ${message}`,
  )
  expect(found).toEqual([
    `warning HAMUR_W1360 ${await place("missingColumn")} the query does not select done, note, which Row<"todos"> names; name the row it returns: Pick<Row<"todos">, "id" | "title">`,
    `warning HAMUR_W1360 ${await place("extraColumn")} the query selects title, which the named row does not have`,
    `warning HAMUR_W1360 ${await place("wrongType")} the query returns title as string, but { id: number; title: number } says number`,
    `warning HAMUR_W1360 ${await place("leftJoinNotNull")} the query returns label as string | null, but { id: number; label: string } says string`,
  ])
})
