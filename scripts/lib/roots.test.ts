import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { missingRoots as apiDocs } from "../check-api-docs.ts"
import { missingRoots as links } from "../check-links.ts"
import { missingRoots as modules } from "../check-modules.ts"
import { missingRoots as deprecations } from "../check-deprecations.ts"
import { missingRoots as skips } from "../check-skips.ts"
import { rootProblem, rootProblems, TYPECHECK_ROOTS, TYPEGEN_ROOTS } from "./roots.ts"

const roots: string[] = []

function tree(files: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-roots-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

test("a missing path and an empty folder are told apart", () => {
  const root = tree({ "full/a.md": "", "empty/.keep": "" })
  mkdirSync(join(root, "bare"))
  expect(rootProblem("x.ts", root, "full")).toBeUndefined()
  expect(rootProblem("x.ts", root, "gone")).toBe("x.ts: gone does not exist")
  expect(rootProblem("x.ts", root, "bare")).toBe("x.ts: no files under bare")
  expect(rootProblem("x.ts", root, "empty", "**/*.md")).toBe("x.ts: no files under empty")
})

test("check-api-docs names a missing docs folder and a missing adapter folder", () => {
  const root = tree({ "packages/hamur/src/index.ts": "" })
  const problems = apiDocs(root)
  expect(problems).toContain("check-api-docs.ts: apps/web/content/14-api-reference does not exist")
  expect(problems).toContain("check-api-docs.ts: packages/adapter-angular/src/index.ts does not exist")
  expect(problems).toContain("check-api-docs.ts: packages/adapter-react/src/index.ts does not exist")
})

test("check-api-docs passes when the pages and every listed adapter exist", () => {
  const files: Record<string, string> = { "apps/web/content/14-api-reference/adapters.md": "" }
  for (const name of ["react", "vue", "preact", "svelte", "solid", "html", "angular"])
    files[`packages/adapter-${name}/src/index.ts`] = ""
  expect(apiDocs(tree(files))).toEqual([])
})

test("check-deprecations names a missing source folder and page", () => {
  expect(deprecations(tree())).toEqual([
    "check-deprecations.ts: packages/hamur/src does not exist",
    "check-deprecations.ts: apps/web/content/16-deprecations.md does not exist",
  ])
})

test("check-links names a missing apps/web and one without Markdown", () => {
  expect(links(tree())).toEqual(["check-links.ts: apps/web does not exist"])
  expect(links(tree({ "apps/web/content/a.txt": "" }))).toEqual(["check-links.ts: no files under apps/web"])
})

test("check-modules names a missing registry", () => {
  expect(modules(tree())).toEqual(["check-modules.ts: apps/web/data/modules.json does not exist"])
})

test("check-skips names each missing root and one without source files", () => {
  expect(skips(tree())).toEqual(["check-skips.ts: tests does not exist", "check-skips.ts: packages does not exist"])
  expect(skips(tree({ "tests/a.md": "", "packages/b.md": "" }))).toEqual([
    "check-skips.ts: no files under tests",
    "check-skips.ts: no files under packages",
  ])
})

test("typegen-all and typecheck-roots name each missing group", () => {
  const root = tree({ "apps/web/a.md": "" })
  expect(rootProblems("typegen-all.ts", root, TYPEGEN_ROOTS)).toEqual([
    "typegen-all.ts: apps/playground does not exist",
    "typegen-all.ts: examples does not exist",
    "typegen-all.ts: packages does not exist",
    "typegen-all.ts: apps/migrate does not exist",
  ])
  expect(rootProblems("typecheck-roots.ts", root, TYPECHECK_ROOTS)).toEqual([
    "typecheck-roots.ts: apps/playground does not exist",
    "typecheck-roots.ts: examples does not exist",
  ])
})
