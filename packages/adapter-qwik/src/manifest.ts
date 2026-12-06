/** What a build answers for `@hamur/adapter-qwik/manifest`: the client build's `symbol → chunk` mapping and its hash. */
export interface QwikSymbolManifest {
  manifestHash: string
  mapping: Record<string, string>
}

function unbuilt(): never {
  throw new Error(
    "@hamur/adapter-qwik/manifest is written by the adapter's build plugin; import it only from code that Hamur builds",
  )
}

export const manifest: QwikSymbolManifest = unbuilt()
