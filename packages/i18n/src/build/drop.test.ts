import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { keepMatcher, readClientInputs } from "./drop.ts"

test("* is one segment and ** is any run, and a dot in a glob is literal", () => {
  const status = keepMatcher("status.*")
  expect(["status.ok", "status.fail"].every((key) => status.test(key))).toBe(true)
  expect(status.test("status.a.b")).toBe(false)
  expect(status.test("xstatus.ok")).toBe(false)
  expect(status.test("statusxok")).toBe(false)
  expect(keepMatcher("status.**").test("status.a.b")).toBe(true)
  expect(keepMatcher("home.title").test("home.title")).toBe(true)
})

let dir: string
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-i18n-drop-"))
  await mkdir(join(dir, "app"), { recursive: true })
  await mkdir(join(dir, "node_modules/lib"), { recursive: true })
  await writeFile(join(dir, "app/a.ts"), 'const { t } = useI18n();\nt("a.one");\nt.rich("a.two", {}, {});')
  await writeFile(join(dir, "app/b.ts"), "const { t } = useI18n();\n\nt(`b.${n}`);")
  await writeFile(join(dir, "node_modules/lib/x.ts"), 'const { t } = useI18n();\nt(key);\nt("lib.key");')
  await writeFile(join(dir, "app/style.css"), "a { color: red }")
})
afterAll(() => rm(dir, { recursive: true, force: true }))

test("the literal keys of the metafile inputs are read, node_modules and non-source files are not", async () => {
  const read = await readClientInputs(["app/a.ts", "node_modules/lib/x.ts", "app/style.css", "hamur-virtual:x"], dir)
  expect([...read.keys].sort()).toEqual(["a.one", "a.two"])
  expect(read.dynamic).toBeUndefined()
})

test("the first non-literal key is reported with its file and line", async () => {
  const read = await readClientInputs(["app/a.ts", "app/b.ts"], dir)
  expect(read.dynamic).toEqual({ file: join(dir, "app/b.ts"), line: 3 })
  expect([...read.keys].sort()).toEqual(["a.one", "a.two"])
})
