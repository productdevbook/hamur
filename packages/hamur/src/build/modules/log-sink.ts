import type { VirtualModuleSpec } from "../vfs.ts"
import { kitState } from "../../kit/context.ts"
import { shownFile } from "../paths.ts"

const q = JSON.stringify

export default {
  id: "#hamur/log-sink",
  source: (hamur) => {
    const { options } = hamur
    const addedSink = kitState(hamur).logSink
    if (!addedSink) return
    return () =>
      `export { default } from ${q(addedSink.src)};\nexport const src = ${q(shownFile(options.rootDir, addedSink.src))};\n`
  },
} satisfies VirtualModuleSpec
