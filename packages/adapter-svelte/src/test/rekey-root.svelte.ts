export function slugState(initial: string): { value: string } {
  const slug = $state({ value: initial })
  return slug
}

export function root(run: () => void): () => void {
  return $effect.root(run)
}

export function flag(initial: boolean): { value: boolean } {
  const state = $state({ value: initial })
  return state
}

export function queryState(page: number): { page: number } {
  const query = $state({ page })
  return query
}
