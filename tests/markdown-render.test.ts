import { join } from "node:path"
import { expect, test } from "bun:test"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, serveOutput, type ServedOutput } from "./utils/app.ts"
import { MARKDOWN_APP, MARKDOWN_HTML } from "./utils/markdown.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

test("renderMarkdownAst gives in the node preset's server the string it gives in Bun", async () => {
  const app = await createApp(
    MARKDOWN_APP,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node" }));`,
  )
  let served: ServedOutput | undefined
  try {
    await build(await createContext({ rootDir: app.root }))
    served = await serveOutput(app.root, "node")
    expect(await (await fetch(`${served.origin}/md`)).text()).toBe(MARKDOWN_HTML)
  } finally {
    await served?.stop()
    await app.cleanup()
  }
}, 120_000)
