import { test } from "bun:test"
import { compileSvelte, compileSvelteModule } from "../../../adapter-svelte/src/plugin.ts"
import { expectHome, installMdi, registerVirtualModules, renderContext } from "./test/support.ts"

registerVirtualModules()
Bun.plugin({
  name: "hamur-icon-svelte-server",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad(
      {
        filter: /(adapter-svelte[\\/]src|icon[\\/]src[\\/]adapters)[\\/](test[\\/])?[^\\/]*\.svelte$/,
        namespace: "file",
      },
      async ({ path }) => ({
        contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
        loader: "js",
      }),
    )
  },
})

const { render } = await import("../../../adapter-svelte/src/runtime/server.ts")
const { default: Page } = await import("./test/IconPage.svelte")

installMdi()

test("an SVG-mode Icon draws mdi:home from the collections loadIconCollections read, with fetch stubbed to throw", async () => {
  expectHome(String((await render(renderContext(Page))).body))
})
