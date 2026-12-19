import type { BunPlugin } from "bun"
import { appGlobal } from "../shared/app-id.ts"

export const DEV_PLUGINS_KEY = appGlobal("DevPlugins")

const bridge: BunPlugin = {
  name: "hamur-dev-bridge",
  async setup(build) {
    const plugins = ((globalThis as Record<string, unknown>)[DEV_PLUGINS_KEY] ?? []) as BunPlugin[]
    for (const plugin of plugins) await plugin.setup(build)
  },
}

export default bridge
