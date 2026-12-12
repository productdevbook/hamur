import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { localChecks } from "./check-changed.ts"

const workflow = {
  jobs: {
    static: {
      steps: [{ run: "bun install --frozen-lockfile" }, { run: "bun run lint" }, { run: "bun run check:names" }],
    },
    check: { steps: [{ run: "bun run typegen" }, { run: "files=$(bun scripts/shard-tests.ts)\nbun run test $files" }] },
    packed: { steps: [{ run: 'bun scripts/packed-apps.ts "$RUNNER_TEMP/tarballs"' }] },
    webkit: { steps: [{ run: "bun scripts/published.ts bun test tests/browser/create-page-webkit.test.ts" }] },
  },
}
const all = [
  "packages/hamur/src/build/door.slow.test.ts",
  "packages/hamur/src/build/door.test.ts",
  "packages/hamur/src/build/door.fuzz.test.ts",
  "packages/hamur/src/build/glob.test.ts",
  "packages/hamur/src/build/glob.slow.test.ts",
  "scripts/release.slow.test.ts",
  "scripts/select-checks.test.ts",
  "tests/cli.slow.test.ts",
]

test("a source file runs the tests beside it and leaves the slow ones to CI", () => {
  const plan = localChecks(["packages/hamur/src/build/door.ts"], workflow, all)
  expect(plan.tests).toEqual(["packages/hamur/src/build/door.fuzz.test.ts", "packages/hamur/src/build/door.test.ts"])
  expect(plan.skipped).toEqual(["packages/hamur/src/build/door.slow.test.ts"])
})

test("the commands are those of the jobs select-checks chooses, without setup and tests", () => {
  const plan = localChecks(["packages/hamur/src/build/door.ts"], workflow, all)
  expect(plan.commands).toEqual(["bun run lint", "bun run check:names"])
  expect(plan.left).toEqual(["packed", "webkit"])
})

test("a change that select-checks routes to scripts runs their tests, and the slow ones are skipped", () => {
  const plan = localChecks(["scripts/check-names.ts"], workflow, all)
  expect(plan.tests).toEqual(["scripts/select-checks.test.ts"])
  expect(plan.skipped).toEqual(["scripts/release.slow.test.ts"])
  expect(plan.left).toEqual([])
})

test("a changed slow test is skipped, not run", () => {
  const plan = localChecks(["tests/cli.slow.test.ts"], workflow, all)
  expect(plan.tests).toEqual([])
  expect(plan.skipped).toEqual(["tests/cli.slow.test.ts"])
})

test("package.json names the script, and check.yml has no .slow. filter", () => {
  const root = join(import.meta.dir, "..")
  const scripts = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).scripts
  expect(scripts["check:changed"]).toBe("bun scripts/check-changed.ts")
  expect(readFileSync(join(root, ".github/workflows/check.yml"), "utf8")).not.toContain(".slow.")
})
