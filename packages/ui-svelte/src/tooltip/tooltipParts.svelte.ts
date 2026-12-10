import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import { useInstance } from '../internals/primitive.svelte'

/** The nearest `Tooltip.Provider`'s instance, which each trigger passes to its slot as `provider`. */
export function useTooltipProvider() {
  const provider = useInstance(tooltipProviderPrimitive.name)
  return () => ({ provider })
}
