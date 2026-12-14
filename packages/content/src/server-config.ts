import type { ContentLoader } from "./types.ts"

export { defineCollection, defineContentConfig, defineLiveCollection, defineTransformer } from "./define.ts"
export { image } from "./image.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5386 } from "hamur/diagnostics/content/HAMUR_E5386"

/** The server never runs a build-time loader: these keep `content.config.ts` importable there without the build's Node modules. */
const buildOnly = (name: string): ContentLoader => ({
  name,
  load: () => Promise.reject(new Error(`content: ${name}() runs at build only`)),
})

export const glob = (): ContentLoader => buildOnly("glob")

export const file = (): ContentLoader => buildOnly("file")

export const fromComponent = (path: string) => ({
  "~standard": {
    version: 1,
    vendor: "hamur",
    validate() {
      throw new DiagnosticError(HAMUR_E5386, { path })
    },
  },
})
