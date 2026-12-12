import type { VirtualModuleSpec } from "../vfs.ts"
import type { HamurContext } from "../context.ts"
import { sourceDirs } from "../layers.ts"
import { join } from "node:path"

const q = JSON.stringify

export const ROUTER_OPTIONS_FILES = ["router.options.ts", "router.options.js", "router.options.mjs"]

/** `#hamur/router-options` (client only): the default exports of every layer's `app/router.options.ts`, merged so a higher layer's key wins. */
async function routerOptionsModule(hamur: HamurContext): Promise<string> {
  const files: string[] = []
  for (const { srcDir } of sourceDirs(hamur.options)) {
    for (const name of ROUTER_OPTIONS_FILES) {
      const file = join(srcDir, name)
      if (!(await Bun.file(file).exists())) continue
      files.unshift(file)
      break
    }
  }
  return [
    ...files.map((file, index) => `import options${index} from ${q(file)};`),
    `export default Object.assign({}${files.map((_, index) => `, options${index}`).join("")});`,
    "",
  ].join("\n")
}

export default {
  id: "#hamur/router-options",
  source: (hamur) => () => routerOptionsModule(hamur),
} satisfies VirtualModuleSpec
