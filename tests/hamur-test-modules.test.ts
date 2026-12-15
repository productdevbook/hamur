import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { forEachAdapter } from "../packages/hamur/src/test/index.ts"
import { runCheck, validateModuleFile, type ConformanceLibrary } from "./conformance/module-runner.ts"
import { linkPackages } from "./utils/app.ts"

const LIBRARIES: ConformanceLibrary[] = ["react", "vue", "preact", "svelte", "solid", "html"]
const FIXTURES = join(import.meta.dir, "fixtures")
const ADDED_PAGE = "---\ntitle: Added\n---\n\n# Added by overrides\n"

const demo = validateModuleFile("tests/conformance/modules/demo.ts", await import("./conformance/modules/demo.ts"))
const demoModule = (await import(demo.module)).default

const root = await mkdtemp(join(tmpdir(), "hamur-module-harness-"))
afterAll(() => rm(root, { recursive: true, force: true }))

for (const library of LIBRARIES) {
  const dir = join(root, library)
  await cp(join(FIXTURES, `conformance-${library}`), dir, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(dir)
  const files: Record<string, string | Uint8Array> = {
    ...demo.files?.(library),
    "app/module-pages/added.md": ADDED_PAGE,
  }
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), content)
  }
}

forEachAdapter(
  root,
  (library, app) => {
    for (const check of demo.checks) test(`${check.path} · ${check.name}`, () => runCheck(demo, library, check, app()))

    test("a page added through overrides answers beside the fixture's pages", async () => {
      expect(await app().html("/added")).toContain("Added by overrides")
      expect((await app().fetch("/about")).status).toBe(200)
    })

    test("the app is built in place into a temp dir", () => {
      expect(app().rootDir).toBe(join(root, library))
      expect(app().outputDir).toContain(join(root, library, "node_modules/.cache/hamur-test-"))
    })
  },
  { overrides: { modules: [demoModule], dir: { pages: ["pages", "module-pages"] } } },
)
