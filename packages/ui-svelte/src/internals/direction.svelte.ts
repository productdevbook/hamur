import { resolveDirection } from '@hamur/ui-core'
import type { TextDirection } from '@hamur/ui-core'
import { useInstance, useSelect } from './primitive.svelte'

export type { TextDirection }

const select = (_: unknown, options: { direction?: TextDirection | undefined }) => options.direction

/**
 * The text direction set by the nearest `DirectionProvider`, `ltr` without one. Read `.value` where
 * it is used (a template or a `$derived`) so the reading follows the provider's `direction`.
 */
export function useDirection(): { readonly value: TextDirection } {
  const instance = useInstance('direction-provider')
  const provided = instance && useSelect(instance, select)
  return {
    get value() {
      return resolveDirection(provided?.value)
    },
  }
}

/** The nearest `DirectionProvider`'s direction, `undefined` without one (no `ltr` fallback). */
export function useProvidedDirection(): { readonly value: TextDirection | undefined } | undefined {
  const instance = useInstance('direction-provider')
  const provided = instance && useSelect(instance, select)
  return provided
    ? {
        get value() {
          return resolveDirection(provided.value)
        },
      }
    : undefined
}
