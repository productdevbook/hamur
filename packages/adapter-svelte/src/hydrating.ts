let hydrating = false
// Hydrating a non-empty `{@html}` adopts the server nodes as they are; an empty one fails the whole root's hydration.
const ADOPT_SERVER_NODES = "<!---->"

/** Called around the `hydrate` of a root (the page's, an island's), so a part that keeps its server nodes does so only then. */
export function whileHydratingPage<T>(run: () => T): T {
  hydrating = true
  try {
    return run()
  } finally {
    hydrating = false
  }
}

/** The `{@html}` of a part that keeps its server nodes in the browser: the marker that adopts them while a root hydrates, else nothing. */
export function keptServerHTML(): string {
  return hydrating ? ADOPT_SERVER_NODES : ""
}
