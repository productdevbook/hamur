import { expect, test } from "bun:test"
import { join, resolve } from "node:path"
import { holdsDevConfig, renderDevBunfig } from "./bunfig.ts"
import { configFlag } from "./middleware.ts"

test("configFlag reads each form of Bun's --config flag, resolved from the start directory", () => {
  for (const flags of [
    ["--config=.hamur/dev/bunfig.toml"],
    ["--config", ".hamur/dev/bunfig.toml"],
    ["-c=/app/.hamur/dev/bunfig.toml"],
    ["--smol", "-c", ".hamur/dev/bunfig.toml"],
  ])
    expect(configFlag(flags, "/app")).toBe(resolve("/app/.hamur/dev/bunfig.toml"))
  expect(configFlag([], "/app")).toBeUndefined()
  expect(configFlag(["--smol"], "/app")).toBeUndefined()
  expect(configFlag(["--config"], "/app")).toBeUndefined()
})

const BRIDGE = join(import.meta.dir, "bridge.ts")

test("a root bunfig.toml that loads the bridge and holds every define counts as the generated config, and the bridge is listed once", () => {
  const define = { "import.meta.appId": '"app"' }
  const generated = renderDevBunfig(undefined, "/app", define)
  expect(holdsDevConfig(generated, "/app", define)).toBe(true)
  expect(holdsDevConfig(generated, "/app", { ...define, "import.meta.worker": "false" })).toBe(false)
  expect(holdsDevConfig("[serve.static]\nplugins = []\n", "/app", {})).toBe(false)
  expect(holdsDevConfig(generated.replace(/^cssTarget.*\n/m, ""), "/app", define)).toBe(false)
  expect(holdsDevConfig(generated.replace(/^cssTarget.*$/m, 'cssTarget = "chrome120"'), "/app", define)).toBe(true)
  expect(holdsDevConfig("not = [toml", "/app", {})).toBe(false)
  const again = Bun.TOML.parse(renderDevBunfig(generated, "/app", define)) as {
    serve: { static: { plugins: string[] } }
  }
  expect(again.serve.static.plugins).toEqual([BRIDGE])
})
