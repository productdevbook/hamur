import { tooltipProviderPrimitive } from '@hamur/ui-dom/tooltip'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string, any>

/** The Text takes the nearest `Tooltip.Provider`'s delays. */
export function useTruncatedTextText(slotProps: () => Props, rest: () => Props) {
  const provider = useInstance(tooltipProviderPrimitive.name)
  return { slot: () => ({ ...slotProps(), provider }), rest }
}
