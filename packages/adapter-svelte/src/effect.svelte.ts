export function watch(run: () => void | (() => void)): void {
  $effect(run)
}

export function watchPre(run: () => void | (() => void)): void {
  $effect.pre(run)
}

/** A new array marks a source notification even when a getter returns the same object. */
export function watchSources(sources: readonly (() => unknown)[], run: (values: unknown[]) => void): void {
  const values = $derived.by(() => sources.map((source) => source()))
  $effect(() => run(values))
}
