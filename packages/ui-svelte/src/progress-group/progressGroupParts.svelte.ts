import { useInstance } from '../internals/primitive.svelte'

/** An Item makes its instance with the group's. */
export function useProgressGroupItem(_uid: string) {
  const root = useInstance('progress-group')
  if (!root) {
    throw new Error(
      'Base UI: ProgressGroupRootContext is missing. ProgressGroup parts must be placed within <ProgressGroup.Root>.',
    )
  }
  return () => ({ root })
}
