import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import { directionProviderPrimitive, resolveDirection } from '@hamur/ui-core/direction'
import type { TextDirection } from '@hamur/ui-core/direction'
import { injectInstance, useOption } from './primitive'

const selectDirection = (_: unknown, options: { direction: TextDirection }) => options.direction

/**
 * The direction ref of the nearest `DirectionProvider`, `undefined` without one: for a part that
 * falls back to its locale's direction when no provider is set (Scheduler).
 */
export function useDirectionContext(): ComputedRef<TextDirection> | undefined {
  const instance = injectInstance(directionProviderPrimitive)
  if (!instance) return undefined
  const direction = useOption(instance, selectDirection)
  return computed(() => resolveDirection(direction.value))
}

/**
 * The text direction set by the nearest `DirectionProvider`, `ltr` without one. It is a ref, so a
 * component that reads it in a render function or a `computed` follows the provider's prop.
 */
export function useDirection(): ComputedRef<TextDirection> {
  const direction = useDirectionContext()
  return computed(() => resolveDirection(direction?.value))
}
