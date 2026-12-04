import { test } from "bun:test"
import { h } from "vue"
import { render } from "../../../adapter-vue/src/runtime/server.ts"
import { expectHome, installMdi, registerVirtualModules, renderContext } from "./test/support.ts"

registerVirtualModules()
const { Icon } = await import("./vue.ts")
installMdi()

test("an SVG-mode Icon draws mdi:home from the collections loadIconCollections read, with fetch stubbed to throw", async () => {
  expectHome(
    String((await render(renderContext({ setup: () => () => h(Icon, { name: "mdi:home", mode: "svg" }) }))).body),
  )
})
