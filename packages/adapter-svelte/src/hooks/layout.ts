import { getContext } from "svelte"
import { layoutOf, layoutSegments } from "hamur/adapter"
import type { Level } from "../contexts.ts"
import { LEVEL_KEY, OUTLET_VALUE_KEY, useAppState } from "../contexts.ts"

export function useOutletContext<T = unknown>(): { readonly value: T } {
  const above = getContext<{ readonly value: unknown } | undefined>(OUTLET_VALUE_KEY)
  return {
    get value() {
      return above?.value as T
    },
  }
}

export function useLayoutSegments(slot?: string): { readonly value: string[] } {
  const read = useAppState("useLayoutSegments")
  const level = getContext<Level | undefined>(LEVEL_KEY)
  return {
    get value() {
      return layoutSegments(read().route, level?.id, slot, level?.components[level.index]?.outlets)
    },
  }
}

export function useLayoutSegment(slot?: string): { readonly value: string | null } {
  const segments = useLayoutSegments(slot)
  return {
    get value() {
      return segments.value[0] ?? null
    },
  }
}

export function useLayout(): { readonly value: { name: string | false; props: Record<string, unknown> } } {
  const read = useAppState("useLayout")
  return {
    get value() {
      return layoutOf(read())
    },
  }
}
