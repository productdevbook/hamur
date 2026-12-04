import { expect, test } from "bun:test"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, serveOutput, type ServedOutput } from "./utils/app.ts"
import { MARKDOWN_APP, MARKDOWN_HTML } from "./utils/markdown.ts"

test("renderMarkdownAst gives in the node preset's server the string it gives in Bun", async () => {
  const app = await createApp(MARKDOWN_APP, `export default { framework: "fake", preset: "node" };`)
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
