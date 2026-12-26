import { asyncDataSlot, asyncDataWatch, fetchSlots } from "hamur/adapter"

const changed = asyncDataWatch()
changed("search:a", ["a"], true)
export const refresh = changed("search:b", ["b"], true)

export function search(term: () => string) {
  const slot = asyncDataSlot(() => fetchSlots("/search", { query: () => ({ term: term() }) }))
  return () => ({ key: slot.keyOf(), handler: slot.handlerFor() })
}
