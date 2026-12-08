import { DiagnosticError } from "hamur/adapter"

/** What a build answers for `@hamur/adapter-qwik/manifest`: the client build's `symbol → chunk` mapping and its hash. */
export interface QwikSymbolManifest {
  manifestHash: string
  mapping: Record<string, string>
}

function unbuilt(): never {
  throw new DiagnosticError(
    "HAMUR_E4710",
    "@hamur/adapter-qwik/manifest is written by the adapter's build plugin; import it only from code that Hamur builds",
  )
}

export const manifest: QwikSymbolManifest = unbuilt()

/** The prefix of the client build's files as the build wrote it (`<cdnURL or baseURL><buildAssetsDir>`); empty under `hamur dev`. */
export const publicPath: string = unbuilt()
