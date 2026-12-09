import { useInstance } from '../internals/primitive.svelte'

/** An Item makes its instance with the group's. */
export function useMeterGroupItem(_uid: string) {
  const root = useInstance('meter-group')
  if (!root) {
    throw new Error(
      'Base UI: MeterGroupRootContext is missing. MeterGroup parts must be placed within <MeterGroup.Root>.',
    )
  }
  return () => ({ root })
}
