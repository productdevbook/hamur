import type { ContentStore } from "./store.ts"

let current: ContentStore | undefined

/** The door's plugin hands over `#hamur/content/store` at start, so `queryCollection` reaches it without the client graph importing it. */
export function setServerStore(store: ContentStore): void {
  current = store
}

export function serverStore(): ContentStore | undefined {
  return current
}
