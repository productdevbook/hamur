import { drillDownMenuPrimitive } from '@hamur/ui-dom/drill-down-menu'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'

/** A Level makes its instance with the menu's. */
export function injectDrillDownMenuLevel(_owner?: unknown): PartHooks {
  const menu = injectRoot(drillDownMenuPrimitive)
  return { options: () => ({ menu: instanceOf(menu) }) }
}
