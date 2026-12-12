import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { sourceDirs } from "../layers.ts"
import { resolve, join } from "node:path"
import { existsSync } from "node:fs"
import { shownFile } from "../module-parts.ts"

const q = JSON.stringify

const FOLDER_CONFIG_EXTENSIONS = [".ts", ".mts", ".js", ".mjs"]

/** The `_meta` file in the first pages folder of the app and of each layer, app first; its middleware runs on every route. */
function rootFolderConfigs(hamur: HamurContext): string[] {
  return sourceDirs(hamur.options).flatMap(({ srcDir }) => {
    const root = resolve(srcDir, hamur.options.dir.pages[0]!)
    const file = FOLDER_CONFIG_EXTENSIONS.map((extension) => join(root, `_meta${extension}`)).find((path) =>
      existsSync(path),
    )
    return file ? [file] : []
  })
}

export default {
  id: "#hamur/middleware",
  source: (hamur) => {
    const { options } = hamur
    return () => {
      const entries = [
        ...hamur.middleware.map(
          (entry) => `  { name: ${q(shownFile(options.rootDir, entry.path))}, load: () => import(${q(entry.path)}) },`,
        ),
        ...rootFolderConfigs(hamur).map(
          (file) => `  { name: ${q(shownFile(options.rootDir, file))}, meta: true, load: () => import(${q(file)}) },`,
        ),
      ]
      return entries.length ? `export default [\n${entries.join("\n")}\n];\n` : "export default [];\n"
    }
  },
} satisfies VirtualModuleSpec
