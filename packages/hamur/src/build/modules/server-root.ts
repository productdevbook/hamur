import type { VirtualModuleSpec } from "../vfs.ts"
import { serverRootOrder, doorTable } from "../functions.ts"
import { shownFile } from "../module-parts.ts"

const q = JSON.stringify

export default {
  id: "#hamur/server-root",
  source: (hamur) => {
    const { vfs, options } = hamur
    return (target) => {
      if (target === "client") return "export default [];\n"
      const roots = serverRootOrder(doorTable(hamur))
      for (const [index, { root }] of roots.entries()) vfs.set(`#hamur/server-root-${index}`, () => root.text, "ts")
      return [
        ...roots.map((_, index) => `import root${index} from "#hamur/server-root-${index}";`),
        `export default [${roots.map(({ door }, index) => `{ door: ${q(shownFile(options.rootDir, door.door))}, kind: ${q(door.kind)}, server: root${index} }`).join(", ")}];`,
        "",
      ].join("\n")
    }
  },
} satisfies VirtualModuleSpec
