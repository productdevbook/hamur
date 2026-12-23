import { useInstance } from '../internals/primitive.svelte'

/** A Level makes its instance with the menu's. */
export function useDrillDownMenuLevel(_uid: string) {
  const menu = useInstance('drill-down-menu')
  if (!menu) {
    throw new Error(
      'Base UI: DrillDownMenuRootContext is missing. DrillDownMenu parts must be placed within <DrillDownMenu.Root>.',
    )
  }
  return () => ({ menu })
}
