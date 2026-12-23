import type { ComputedRef } from "vue"
import { computed, inject } from "vue"
import { requireApp, layoutSegments } from "hamur/adapter"
import { EntryKey, SlotTreesKey, LayoutKey, OutletValueKey, RouteKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

export function useOutletContext<T = unknown>(): ComputedRef<T> {
  const value = inject(OutletValueKey, null)
  return computed(() => value?.() as T)
}

export function useLayoutSegments(slot?: string): ComputedRef<string[]> {
  const route = inject(RouteKey, null)
  const entry = inject(EntryKey, null)
  const trees = inject(SlotTreesKey, null)
  if (!route || !entry) requireApp("useLayoutSegments", HAMUR_E4104)
  return computed(() => layoutSegments(route, entry(), slot, trees?.()))
}

export function useLayoutSegment(slot?: string): ComputedRef<string | null> {
  const segments = useLayoutSegments(slot)
  return computed(() => segments.value[0] ?? null)
}

export function useLayout(): ComputedRef<{ name: string | false; props: Record<string, unknown> }> {
  const layout = inject(LayoutKey, null)
  if (!layout) requireApp("useLayout", HAMUR_E4104)
  return layout
}
