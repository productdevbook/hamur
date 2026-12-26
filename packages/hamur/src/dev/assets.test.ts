import { expect, test } from "bun:test"
import { join } from "node:path"
import { createApp } from "../../../../tests/utils/app.ts"
import { createContext } from "../build/context.ts"
import { createDevAssets } from "./assets.ts"

test("an asset with a space and a percent sign in its name is served at its URL", async () => {
  const app = await createApp({
    "app/pages/index.ts": `export default () => "home";`,
    "app/assets/50% a%20b.txt": "asset",
  })
  try {
    const assets = createDevAssets(await createContext({ rootDir: app.root, dev: true }))
    const url = await assets.url(join(app.root, "app/assets/50% a%20b.txt"))
    expect(url).toMatch(/\/50%25%20a%2520b-[0-9a-f]+\.txt$/)
    const response = await assets.serve(new Request(new URL(url, "http://localhost")))
    expect(await response?.text()).toBe("asset")
  } finally {
    await app.cleanup()
  }
})
