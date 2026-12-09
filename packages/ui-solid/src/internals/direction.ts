import { useContext } from 'solid-js'
import { directionProviderPrimitive, resolveDirection } from '@hamur/ui-core'
import type { TextDirection } from '@hamur/ui-core'
import { instanceContext, useSelect } from './primitive'

const Context = instanceContext(directionProviderPrimitive)

/**
 * The text direction set by the nearest `DirectionProvider`, `ltr` without one. It is an accessor,
 * so a direction that changes is read where it is used.
 */
export function useDirection(): () => TextDirection {
  return useProvidedDirection() ?? (() => resolveDirection(undefined))
}

/**
 * The direction of the nearest `DirectionProvider` as an accessor, or `null` without one: for a
 * part whose own default (a locale's direction) applies only outside a provider.
 */
export function useProvidedDirection(): (() => TextDirection) | null {
  const instance = useContext(Context)
  if (!instance) return null
  const direction = useSelect(instance, (_, options) => options.direction)
  return () => resolveDirection(direction())
}
