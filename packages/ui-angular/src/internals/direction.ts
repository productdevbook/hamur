import { computed, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import { resolveDirection } from '@hamur/ui-core'
import type { TextDirection } from '@hamur/ui-core'
import { directionProviderPrimitive } from '@hamur/ui-core/direction'
import { tokenOf } from './primitive'

export type { TextDirection }

const DEFAULT = computed<TextDirection>(() => resolveDirection(undefined))

/** The direction of the nearest `DirectionProvider`, `null` without one (Scheduler's locale). */
export function injectProvidedDirection(): Signal<TextDirection> | null {
  const root = inject(tokenOf(directionProviderPrimitive), { optional: true })
  return (
    root &&
    computed(() => resolveDirection(root.options?.()['direction'] as TextDirection | undefined))
  )
}

/** The text direction set by the nearest provider, `ltr` without one. */
export function injectDirection(): Signal<TextDirection> {
  return injectProvidedDirection() ?? DEFAULT
}
