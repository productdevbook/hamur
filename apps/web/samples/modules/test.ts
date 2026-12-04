import { buildModuleFixture, forEachAdapter } from "hamur/test"
import { expect, test } from "bun:test"
import module from "./sitemap.ts"

test("the module adds its route to a plain app", async () => {
  const app = await buildModuleFixture(import.meta.dir + "/fixtures/basic", {
    overrides: { modules: [module], dir: { pages: ["pages", "module-pages"] } },
  })
  try {
    expect((await app.fetch("/added")).status).toBe(200)
  } finally {
    await app.close()
  }
})

forEachAdapter(import.meta.dir + "/fixtures/per-library", (library, app) => {
  test(`the page renders in ${library}`, async () => {
    expect(await app().html("/")).toContain("hello")
  })
})
