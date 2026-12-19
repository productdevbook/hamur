import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { selectAfterPullRequest, selectChecks, type Job } from "./select-checks.ts"

const REPO = join(import.meta.dir, "..")
const LIGHT: Job[] = [
  "packed",
  "workerd",
  "wrangler-dev",
  "conformance",
  "browser",
  "webkit",
  "minimum-bun",
  "check-macos",
  "metrics",
  "preview",
]
const everything = { skip: [], tests: [] }

test.each([
  "packages/hamur/src/index.ts",
  "packages/hamur/templates/react/README.md",
  "packages/starters/docs/html/content/index.md",
  "bun.lock",
  "package.json",
  "bunfig.toml",
  "tsconfig/base.json",
  "LICENSE",
  ".github/workflows/docs.yml",
  "scripts/select-checks.ts",
  "a-new-folder/file.ts",
])("%s runs everything", (path) => {
  expect(selectChecks([path])).toEqual(everything)
  expect(selectChecks(["apps/web/content/01-start.md", path])).toEqual(everything)
})

test.each([
  "packages/ui-react/src/button/Button.tsx",
  "apps/ui/app/pages/index.tsx",
  "apps/ui-showcase/src/site.ts",
  "apps/ui-examples/app/islands/react/Button.tsx",
  "tests/ui/src/button/Button.test.tsx",
  ".github/workflows/ui-verify.yml",
])("%s is left to the UI workflows", (path) => {
  expect(selectChecks([path]).skip).toEqual(LIGHT)
})

test("not knowing what changed runs everything", () => {
  expect(selectChecks(undefined)).toEqual(everything)
  expect(selectChecks([])).toEqual(everything)
})

test.each([
  "apps/web/content/03-routing.md",
  "apps/web/app/pages/index.ts",
  "CONTRIBUTING.md",
  "packages/hamur/README.md",
  "examples/todo/server/index.ts",
  "bench/run.ts",
  "scripts/check-links.ts",
  ".github/ISSUE_TEMPLATE/bug.yml",
])("%s runs the tests of scripts and apps/web, and no job that builds a package", (path) => {
  const { skip, tests } = selectChecks([path])
  expect(skip).toEqual(LIGHT)
  expect(tests).toContain("apps/web")
  expect(tests).toContain("scripts/release.slow.test.ts")
  expect(tests).toContain("scripts/lib/roots.test.ts")
})

test("a script of a job runs that job", () => {
  expect(selectChecks(["scripts/release.ts"]).skip).toEqual(
    LIGHT.filter((job) => job !== "preview" && job !== "packed"),
  )
  expect(selectChecks(["scripts/packed-apps.ts"]).skip).toEqual(LIGHT.filter((job) => job !== "packed"))
  expect(selectChecks(["scripts/measure.ts"]).skip).toEqual(LIGHT.filter((job) => job !== "metrics"))
  expect(selectChecks(["scripts/release.ts", "bench/lib.ts", "README.md"]).skip).toEqual(
    LIGHT.filter((job) => job !== "preview" && job !== "packed" && job !== "metrics"),
  )
})

test("a change to the large app's generator runs its tests in check and browser", () => {
  const { skip, tests } = selectChecks(["bench/large-app/emit.ts"])
  expect(skip).toEqual(LIGHT.filter((job) => job !== "browser"))
  expect(tests).toContain("bench/large-app")
  expect(tests).toContain("tests/large-app.slow.test.ts")
})

test("a change to the tests runs every test and publishes no preview", () => {
  expect(selectChecks(["tests/browser/hmr.test.ts"])).toEqual({ skip: ["preview"], tests: [] })
  expect(selectChecks(["tests/cli.slow.test.ts", "README.md"])).toEqual({ skip: ["preview"], tests: [] })
})

const TESTED: Job[] = [
  "static",
  "check",
  "packed",
  "workerd",
  "wrangler-dev",
  "conformance",
  "browser",
  "webkit",
  "minimum-bun",
]

test("after a pull request passed on a base main has not changed since, main runs none of the jobs it passed", () => {
  const { skip } = selectAfterPullRequest(everything, [])
  expect(skip).toEqual(expect.arrayContaining(TESTED))
  expect(skip).not.toContain("check-macos")
  expect(skip).not.toContain("metrics")
})

test("after a pull request passed, main runs again only what its own changes since that base select", () => {
  expect(selectAfterPullRequest(everything, ["apps/web/content/03-routing.md"])).toEqual({
    skip: TESTED.filter((job) => LIGHT.includes(job)),
    tests: selectChecks(["apps/web/content/03-routing.md"]).tests,
  })
  expect(selectAfterPullRequest(everything, ["packages/ui-react/src/dialog/index.ts"]).skip).toEqual(
    TESTED.filter((job) => LIGHT.includes(job)),
  )
  expect(selectAfterPullRequest(everything, ["packages/hamur/src/index.ts"])).toEqual(everything)
})

test("not knowing what main changed since the pull request's base runs what main's own selection runs", () => {
  const sinceGreen = selectChecks(["README.md"])
  expect(selectAfterPullRequest(sinceGreen, undefined)).toEqual(sinceGreen)
})

const listed = Bun.spawnSync(["git", "ls-files", "-z", "packages", "tests", "bench"], { cwd: REPO })
const files = listed.stdout.toString().split("\0").filter(Boolean)
const texts = new Map(
  files
    .filter((file) => /\.test\.tsx?$/.test(file) || /^(?:tests\/utils|packages\/[^/]+\/test)\/[^/]+\.ts$/.test(file))
    .map((file) => [file, readFileSync(join(REPO, file), "utf8")]),
)

/** `apps/web` in a temporary folder, not the repository's. */
const ELSEWHERE = ["packages/hamur/src/config/detect.test.ts"]

test("a test that reads the docs runs when what it reads changes", () => {
  const missed: string[] = []
  let readers = 0
  for (const [file, text] of texts) {
    if (ELSEWHERE.includes(file)) continue
    for (const [path] of text.matchAll(/\bapps\/web\/[\w./-]*/g)) {
      const name = file.split("/").pop()!
      const tests = /\.test\./.test(name)
        ? [file]
        : [...texts]
            .filter(([other, source]) => /\.test\./.test(other) && source.includes(`/${name}"`))
            .map(([other]) => other)
      for (const reader of tests) {
        readers++
        const changed = /\.\w+$/.test(path) ? path : `${path.replace(/\/$/, "")}/x`
        const selection = selectChecks([changed])
        const runs = selection.tests.length === 0 || selection.tests.some((filter) => reader.includes(filter))
        if (!runs || (reader.startsWith("tests/browser/") && selection.skip.includes("browser")))
          missed.push(`${reader} reads ${path}`)
      }
    }
  }
  expect(missed).toEqual([])
  expect(readers).toBeGreaterThan(0)
})
