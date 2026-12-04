import { expect, test } from "bun:test"
import { isRestartFile } from "./runner.ts"

const ROOT = "/app"
const LAYER = "/layers/base"
const roots = new Set([ROOT, LAYER])

test.each(["package.json", "bun.lock", "bun.lockb", "hamur.config.ts", "bunfig.toml"])(
  "%s in rootDir restarts hamur dev",
  (name) => {
    expect(isRestartFile(`${ROOT}/${name}`, ROOT, roots)).toBe(true)
  },
)

test.each([
  "/app/app/package.json",
  "/app/node_modules/x/package.json",
  "/layers/base/package.json",
  "/app/app/bun.lock",
])("%s does not restart hamur dev", (file) => {
  expect(isRestartFile(file, ROOT, roots)).toBe(false)
})

test("a layer's hamur.config.ts restarts hamur dev", () => {
  expect(isRestartFile(`${LAYER}/hamur.config.ts`, ROOT, roots)).toBe(true)
})

test("with --config the root's own hamur.config.ts restarts nothing, a layer's still does", () => {
  expect(isRestartFile(`${ROOT}/hamur.config.ts`, ROOT, roots, ROOT)).toBe(false)
  expect(isRestartFile(`${ROOT}/bunfig.toml`, ROOT, roots, ROOT)).toBe(true)
  expect(isRestartFile(`${LAYER}/hamur.config.ts`, ROOT, roots, ROOT)).toBe(true)
})
