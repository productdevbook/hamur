import { expect, test } from "bun:test"
import { onlyInertChanges } from "./ui-verify-inert.ts"

const paths = ["packages/ui-*/**", "apps/ui/**", "package.json", "bun.lock"]

const lock = (hamur: string, extra = "", uiDep = "^1.0.0") => `{
  "lockfileVersion": 2,
  "workspaces": {
    "": { "name": "root", "devDependencies": { "x": "1.0.0" } },
    "packages/ui-react": { "name": "@hamur/ui-react", "version": "0.3.0", "dependencies": { "react": "${uiDep}" } },
    "packages/hamur": { "name": "hamur", "version": "${hamur}", },
    "examples/a": { "name": "a", "dependencies": { "hamur": "^${hamur}"${extra} } },
  },
  "packages": { "react": ["react@1.0.0"], },
}`

const run = (changed: string[], files: Record<string, [string, string]>) =>
  onlyInertChanges(paths, changed, (file, side) => files[file]?.[side === "from" ? 0 : 1])

test("a release that bumps versions in workspaces outside the filter is inert", () => {
  const root = JSON.stringify({ name: "r", version: "0.0.6", scripts: {} })
  const next = JSON.stringify({ name: "r", version: "0.0.7", scripts: {} })
  expect(
    run(["package.json", "bun.lock", "packages/hamur/package.json"], {
      "package.json": [root, next],
      "bun.lock": [lock("0.0.6"), lock("0.0.7")],
    }),
  ).toBe(true)
})

test("a change to a UI workspace entry, a resolved package or the root manifest is not inert", () => {
  expect(run(["bun.lock"], { "bun.lock": [lock("0.0.6"), lock("0.0.6", "", "^2.0.0")] })).toBe(false)
  expect(run(["bun.lock"], { "bun.lock": [lock("0.0.6"), lock("0.0.6").replace("react@1.0.0", "react@1.0.1")] })).toBe(
    false,
  )
  expect(
    run(["package.json"], {
      "package.json": [
        JSON.stringify({ version: "1", devDependencies: {} }),
        JSON.stringify({ version: "1", devDependencies: { a: "1" } }),
      ],
    }),
  ).toBe(false)
})

test("any other matching file, or nothing matching, is not inert", () => {
  const same = { "bun.lock": [lock("0.0.6"), lock("0.0.7")] as [string, string] }
  expect(run(["bun.lock", "packages/ui-react/src/index.ts"], same)).toBe(false)
  expect(run(["packages/hamur/src/index.ts"], same)).toBe(false)
})

test("a lockfile that does not parse, or a file that cannot be read, is not inert", () => {
  expect(run(["bun.lock"], { "bun.lock": ["{", "{"] })).toBe(false)
  expect(run(["bun.lock"], {})).toBe(false)
})
