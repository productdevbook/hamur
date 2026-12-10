const unreachable = (): never => {
  throw new Error(
    'Base UI web: React internals (CompositeRoot, CompositeItem) have no custom element.',
  )
}

export const CompositeRoot = unreachable
export const CompositeItem = unreachable
