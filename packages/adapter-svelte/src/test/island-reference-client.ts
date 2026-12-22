// Run by index.test.ts as `bun --conditions=browser`: a page's Island of another library's reference as the browser renders it, into the fake DOM; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { installFakeDom } from "../../../../tests/utils/fake-dom.ts"

installFakeDom()
Bun.plugin({
  name: "hamur-svelte-client-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "client"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "client").code,
      loader: "js",
    }))
  },
})

const { islandReferences } = await import("../../../../tests/utils/island-reference.ts")
const entry = await import("../runtime/island.ts")
const { default: Page } = await import("./IslandReferences.svelte")

const { written, swapped, connects } = await islandReferences(entry, Page)
console.log(JSON.stringify({ written, swapped, connects }))
process.exit(0)
