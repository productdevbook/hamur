import type { VirtualModuleSpec } from "../vfs.ts"
import { pluginsFor, pluginName } from "../../scan/plugins.ts"
import { kitState } from "../../kit/context.ts"
import { shownFile } from "../module-parts.ts"

const q = JSON.stringify

export default {
  id: "#hamur/plugins",
  source: (hamur) => {
    const { options } = hamur
    return (target) => {
      const here = new Set(pluginsFor(hamur.plugins, target))
      const kit = new Set(kitState(hamur).plugins)
      const entries = hamur.plugins.map((plugin) => {
        if (!here.has(plugin)) return `  { name: ${q(pluginName(plugin.src))} },`
        return `  { name: ${q(pluginName(plugin.src))}, file: ${q(shownFile(options.rootDir, plugin.src))}, ${kit.has(plugin) ? "module: true, " : ""}load: () => import(${q(plugin.src)}) },`
      })
      return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
    }
  },
} satisfies VirtualModuleSpec
