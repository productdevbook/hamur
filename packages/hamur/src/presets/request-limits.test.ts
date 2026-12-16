import { join } from "node:path"
import { describe, expect, test } from "bun:test"
import { createApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const files = { "app/pages/index.ts": `export default () => "<h1>home</h1>";` }

async function warnings(preset: string, routeRules: Record<string, unknown>, extra = ""): Promise<string[]> {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, ${extra}routeRules: ${JSON.stringify(routeRules)} }));`,
  )
  const lines: string[] = []
  const warn = console.warn
  console.warn = (line: string) => void lines.push(line)
  try {
    await build(await createContext({ rootDir: app.root }))
    return lines.filter((line) => line.includes("bodyLimit") || line.includes("timeout"))
  } finally {
    console.warn = warn
    await app.cleanup()
  }
}

describe("bodyLimit and timeout rules against the platform's limits", () => {
  const rules = {
    "/upload/**": { bodyLimit: 5_000_000 },
    "/small/**": { bodyLimit: 4_500_000 },
    "/export/**": { timeout: 300 },
    "/quick/**": { timeout: 59 },
    "/minute/**": { timeout: 60 },
  }

  test("vercel warns a bodyLimit above 4.5 MB and a timeout at or above the function's 300 s default", async () => {
    expect(await warnings("vercel", rules)).toEqual([
      "[hamur] " + diagnostic("HAMUR_W2049", 'bodyLimit on "/upload/**" is above Vercel\'s 4.5 MB request body limit'),
      "[hamur] " +
        diagnostic(
          "HAMUR_W2050",
          'Route rule "/export/**" timeout 300 is at or above the vercel function\'s 300 s duration; the platform ends the function first',
        ),
    ])
  })

  test("vercel reads vercel.functions.maxDuration", async () => {
    expect(
      await warnings(
        "vercel",
        { "/export/**": { timeout: 300 }, "/quick/**": { timeout: 59 } },
        "vercel: { functions: { maxDuration: 60 } }, ",
      ),
    ).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2050",
          'Route rule "/export/**" timeout 300 is at or above the vercel function\'s 60 s duration; the platform ends the function first',
        ),
    ])
  })

  test("netlify warns a timeout at or above its 60 s limit and says nothing of the body", async () => {
    expect(await warnings("netlify", rules)).toEqual([
      "[hamur] " +
        diagnostic(
          "HAMUR_W2050",
          'Route rule "/export/**" timeout 300 is at or above the netlify function\'s 60 s duration; the platform ends the function first',
        ),
      "[hamur] " +
        diagnostic(
          "HAMUR_W2050",
          'Route rule "/minute/**" timeout 60 is at or above the netlify function\'s 60 s duration; the platform ends the function first',
        ),
    ])
  })

  test("a server preset has no such limit", async () => {
    expect(await warnings("node", rules)).toEqual([])
  })
})
