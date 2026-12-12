import type { VirtualModuleSpec } from "../vfs.ts"
import { buildIdOf } from "../../runtime/build-id.ts"

const q = JSON.stringify

export default {
  id: "#hamur/manifest",
  source: (hamur) => async () =>
    `export default ${q(hamur.manifest)};\nexport const buildId = ${q(hamur.buildId ?? (await buildIdOf(hamur.manifest)))};\n`,
} satisfies VirtualModuleSpec
