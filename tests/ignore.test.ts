import { join } from "node:path"
import { afterAll, expect, test } from "bun:test"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { ConfigError } from "../packages/hamur/src/config/errors.ts"
import { isIgnoredPath } from "../packages/hamur/src/scan/ignore.ts"
import { createApp } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const cleanups: Array<() => Promise<void>> = []
afterAll(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup()
})

const FILES = {
  "app/pages/index.ts": "export default () => 'home';\n",
  "app/pages/about.ts": "export default () => 'about';\n",
  "app/pages/about.draft.ts": "export default () => 'draft';\n",
  "app/pages/about.draft.load.ts": "export const load = () => ({});\n",
  "app/layouts/default.ts": "export default () => '';\n",
  "app/layouts/default.draft.ts": "export default () => '';\n",
}

async function context(config: string, files: Record<string, string> = FILES) {
  const app = await createApp(files, config)
  cleanups.push(app.cleanup)
  return { app, hamur: await createContext({ rootDir: app.root }) }
}

test('ignore: ["**/*.draft.*"] drops a draft page and its load file from the routes, and the draft layout', async () => {
  const { hamur } = await context(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ignore: ["**/*.draft.*"] }));`,
  )
  expect(hamur.routes.map((route) => route.path).sort()).toEqual(["/", "/about"])
  expect(hamur.layouts.map((layout) => layout.name)).toEqual(["default"])
})

test("without ignore the draft page is a route", async () => {
  const { hamur } = await context(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  expect(hamur.routes).toHaveLength(3)
})

test(".hamurignore in the root drops what its lines match", async () => {
  const { hamur } = await context(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
    { ...FILES, ".hamurignore": "*.draft.*\n" },
  )
  expect(hamur.routes.map((route) => route.path).sort()).toEqual(["/", "/about"])
})

test("ignorePrefix changes the skipped prefix and isIgnoredPath follows it", async () => {
  const { hamur } = await context(
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ignorePrefix: "~" }));`,
    {
      ...FILES,
      "app/pages/~wip.ts": "export default () => '';\n",
      "app/pages/_note.ts": "export default () => '';\n",
    },
  )
  expect(hamur.routes.map((route) => route.path)).not.toContain("/~wip")
  expect(hamur.routes.map((route) => route.path)).toContain("/_note")
  expect(isIgnoredPath(hamur.options, "app/pages/~wip.ts")).toBe(true)
  expect(isIgnoredPath(hamur.options, "app/pages/_note.ts")).toBe(false)
})

test("a bad ignore or ignorePrefix fails the load with a message for each key", async () => {
  const app = await createApp(
    FILES,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ignore: "x", ignorePrefix: "" }));`,
  )
  cleanups.push(app.cleanup)
  const error = await createContext({ rootDir: app.root }).catch((thrown: unknown) => thrown)
  expect(error).toBeInstanceOf(ConfigError)
  expect((error as Error).message).toContain(`ignore must be an array of glob strings (got "x")`)
  expect((error as Error).message).toContain(`ignorePrefix must be a non-empty string (got "")`)
})
