import { expect, test } from "bun:test"
import { mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pushPaths, startsWorkflow } from "./workflow-paths.ts"
import { trackDirectory } from "../tests/utils/processes.ts"

const ROOT = join(import.meta.dir, "..")

test("ui-verify.yml's push filter, anchor and all, is read", async () => {
  const paths = await pushPaths(join(ROOT, ".github/workflows/ui-verify.yml"))
  expect(paths).toContain("packages/ui-*/**")
  expect(paths).toContain("bun.lock")
})

test.each([
  [["packages/ui-react/src/dialog/index.ts"], true],
  [["apps/ui/content/index.md", "packages/hamur/src/index.ts"], true],
  [["bun.lock"], true],
  [["packages/hamur/src/index.ts", "apps/web/content/01-start.md"], false],
  [["packages/uikit/src/index.ts"], false],
  [[], false],
] as const)("%p starts ui-verify.yml: %p", async (changed, starts) => {
  const paths = await pushPaths(join(ROOT, ".github/workflows/ui-verify.yml"))
  expect(startsWorkflow(paths, changed)).toBe(starts)
})

test("a workflow without a push filter starts on any change, and on none without one", async () => {
  const dir = trackDirectory(await mkdtemp(join(tmpdir(), "workflow-paths-")))
  await writeFile(join(dir, "all.yml"), "on:\n  push:\n    branches: [main]\n")
  const paths = await pushPaths(join(dir, "all.yml"))
  expect(paths).toBeUndefined()
  expect(startsWorkflow(paths, ["README.md"])).toBe(true)
  expect(startsWorkflow(paths, [])).toBe(false)
})

test("a filter that excludes paths is refused, not read as one that includes them", async () => {
  const dir = trackDirectory(await mkdtemp(join(tmpdir(), "workflow-paths-")))
  await writeFile(join(dir, "not.yml"), 'on:\n  push:\n    paths: ["packages/**", "!packages/hamur/**"]\n')
  await expect(pushPaths(join(dir, "not.yml"))).rejects.toThrow("!packages/hamur/**")
})
