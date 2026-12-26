/** A new array marks a source notification even when a getter returns the same object. */
export function watchSources(sources: readonly (() => unknown)[]): () => unknown[] {
  const values = $derived.by(() => sources.map((source) => source()))
  return () => values
}
