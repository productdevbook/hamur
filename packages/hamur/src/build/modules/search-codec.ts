import type { VirtualModuleSpec } from "../vfs.ts"
import { join } from "node:path"
import type { HamurContext } from "../context.ts"
import { sourceDirs } from "../layers.ts"

const q = JSON.stringify

const APP_SEARCH_CODEC = join(import.meta.dir, "../../app/search-codec.ts")

export const SEARCH_CODEC_FILES = ["search.ts", "search.js", "search.mjs"]

/** `#hamur/search-codec` (both targets): imported by every entry, it hands the default export of `app/search.ts` (the highest layer's) to the search codec of the app. */
async function searchCodecModule(hamur: HamurContext): Promise<string> {
  for (const { srcDir } of sourceDirs(hamur.options)) {
    for (const name of SEARCH_CODEC_FILES) {
      const file = join(srcDir, name)
      if (await Bun.file(file).exists())
        return [
          `import { setSearchCodec } from ${q(APP_SEARCH_CODEC)};`,
          `import codec from ${q(file)};`,
          "setSearchCodec(codec);",
          "",
        ].join("\n")
    }
  }
  return "export {};\n"
}

export default {
  id: "#hamur/search-codec",
  source: (hamur) => () => searchCodecModule(hamur),
} satisfies VirtualModuleSpec
