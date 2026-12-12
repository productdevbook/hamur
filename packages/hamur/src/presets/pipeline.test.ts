import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createApp, linkPackages, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { COMPOSED_APP, DELEGATING_APP, pipelineConfig, ROUTE_RULES_WARNING } from "../../../../tests/utils/pipeline.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const LOAD_TIMEOUT = 120_000

async function served(files: Record<string, string>): Promise<{ app: FakeApp; server: ServedOutput }> {
  const app = await createApp(files, pipelineConfig("bun"))
  await linkPackages(app.root)
  await build(await createContext({ rootDir: app.root }))
  return { app, server: await serveOutput(app.root, "bun") }
}

describe("defineServer fetch on the bun preset", () => {
  let composed: { app: FakeApp; server: ServedOutput } | undefined
  let delegating: { app: FakeApp; server: ServedOutput } | undefined
  beforeAll(async () => {
    composed = await served(COMPOSED_APP)
    delegating = await served(DELEGATING_APP)
  }, LOAD_TIMEOUT)
  afterAll(async () => {
    for (const run of [composed, delegating]) {
      await run?.server.stop()
      await run?.app.cleanup()
    }
  })

  test("a pipeline with a stage of its own answers /health and serves files, handlers and pages through the rest", async () => {
    const { origin } = composed!.server
    expect(await (await fetch(`${origin}/health`)).text()).toBe("ok")
    expect(await (await fetch(`${origin}/hello.txt`)).text()).toBe("hi")
    expect(await (await fetch(`${origin}/greet`)).text()).toBe("hello")
    const home = await fetch(`${origin}/`, { headers: { accept: "text/html" } })
    expect(await home.text()).toContain("home")
    expect(home.headers.get("x-rule")).toBeNull()
  })

  test("without routeRules() and with a rule configured, the warning is logged once", async () => {
    const { origin, output } = composed!.server
    for (let i = 0; i < 3; i++) await (await fetch(`${origin}/`, { headers: { accept: "text/html" } })).text()
    expect(await (await fetch(`${origin}/warnings`)).json()).toEqual([diagnostic("HAMUR_W2023", ROUTE_RULES_WARNING)])
    expect(output().split(diagnostic("HAMUR_W2023", ROUTE_RULES_WARNING)).length - 1).toBe(1)
  })

  test("a fetch written by hand answers /health and the default pipeline answers the rest, route rules included, with no warning", async () => {
    const { origin, output } = delegating!.server
    expect(await (await fetch(`${origin}/health`)).text()).toBe("ok")
    expect(await (await fetch(`${origin}/greet`)).text()).toBe("hello")
    expect(await (await fetch(`${origin}/hello.txt`)).text()).toBe("hi")
    const home = await fetch(`${origin}/`, { headers: { accept: "text/html" } })
    expect(await home.text()).toContain("home")
    expect(home.headers.get("x-rule")).toBe("1")
    expect(await (await fetch(`${origin}/warnings`)).json()).toEqual([])
    expect(output()).not.toContain("defineServer fetch")
  })
})
