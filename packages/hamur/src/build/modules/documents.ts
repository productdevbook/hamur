import type { VirtualModuleSpec } from "../vfs.ts"
import { minifyHtml } from "../../shared/minify-html.ts"

const q = JSON.stringify

export default {
  id: "#hamur/documents",
  source: (hamur) => {
    const minifyDocuments = hamur.options.build.minifyHtml && !hamur.options.dev
    return () =>
      `export default ${q(Object.fromEntries(hamur.documents.map((document) => [document.name, minifyDocuments ? minifyHtml(document.source) : document.source])))};\n`
  },
} satisfies VirtualModuleSpec
