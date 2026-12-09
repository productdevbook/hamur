import { createUniqueId } from 'solid-js'

/** An id from Solid's owner-tree `createUniqueId` (the same on the server and the client), unless `id` is given. */
export function useBaseUiId(idProp?: () => string | undefined): () => string {
  const generated = `base-ui-${createUniqueId()}`
  return () => idProp?.() ?? generated
}
