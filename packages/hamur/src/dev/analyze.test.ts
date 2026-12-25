import { expect, test } from "bun:test"
import { join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import { runDevAnalyze } from "./analyze.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

test("the sizes are of the config that --config and --set give", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/screens/only.ts": `export default () => "only";`,
      "other.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => { throw new Error("the default config was read") });`,
  )
  try {
    const report = await runDevAnalyze({ rootDir: app.root, configFile: "other.config.ts", set: ["dir.pages=screens"] })
    expect(report.routes.map((route) => route.path)).toEqual(["/only"])
  } finally {
    await app.cleanup()
  }
}, 120_000)
