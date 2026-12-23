import { useInstance } from '../internals/primitive.svelte'

/** An Item makes its instance with the Root's. */
export function useTableOfContentsItem(_uid: string) {
  const root = useInstance('table-of-contents')
  if (!root) {
    throw new Error(
      'Base UI: TableOfContentsRootContext is missing. TableOfContents parts must be placed within <TableOfContents.Root>.',
    )
  }
  return () => ({ root })
}
