import { documentReady, startDocument, type ChunkStyles } from "../app/document-names.ts"
import { payloadId } from "../shared/app-id.ts"
import { parse } from "../shared/serialize.ts"
import type { IslandPayload, LoadIsland } from "./islands.ts"

/** `load`, whose chunk is handed over once the files of the page's documents loaded when the chunk made their list; the generated modules pass it only when the build has a component a document may name. */
export const documentLoad =
  (load: LoadIsland): LoadIsland =>
  (specifier) =>
    load(specifier).then((loaded) => documentReady()?.then(() => loaded) ?? loaded)

/** The same for an island page, whose payload names those files; `styles` loads its chunk graph. */
export function islandDocuments(load: LoadIsland, styles?: () => Promise<ChunkStyles>): LoadIsland {
  const text = document.getElementById(payloadId())?.textContent
  const { documentComponents } = (text ? parse(text) : {}) as IslandPayload
  startDocument(documentComponents, styles)?.catch(() => {})
  return documentLoad(load)
}
