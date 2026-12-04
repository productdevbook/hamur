import { test } from "bun:test"
import { render } from "../../../adapter-html/src/runtime/server.ts"
import { expectHome, installMdi, registerVirtualModules, renderContext } from "./test/support.ts"

registerVirtualModules()
const { Icon } = await import("./html.ts")
installMdi()

test("an SVG-mode Icon draws mdi:home from the collections loadIconCollections read, with fetch stubbed to throw", async () => {
  expectHome(String((await render(renderContext(() => Icon({ name: "mdi:home", mode: "svg" })))).body))
})
