import type { ReactNode } from "react"
import { createElement, useContext, useMemo } from "react"
import { requireApp, layoutSegments, noteOutlet } from "hamur/adapter"
import { HAMUR_E4001 } from "../diagnostics/HAMUR_E4001.ts"
import {
  EntryContext,
  LayoutContext,
  OutletContext,
  OutletValueContext,
  SlotsContext,
  RouteContext,
} from "../contexts.ts"

const isDev = (import.meta as { dev?: boolean }).dev === true

const warnedSlots = new Set<string>()

export function Outlet({ context, name }: { context?: unknown; name?: string }): ReactNode {
  const next = useContext(OutletContext) ?? null
  const slots = useContext(SlotsContext)
  const owner = useContext(EntryContext)
  let child = next
  if (isDev && name === undefined) noteOutlet(owner)
  if (name !== undefined) {
    child = slots?.nodes[name] ?? null
    const key = `${owner}:${name}`
    if (isDev && !(slots && name in slots.nodes) && !warnedSlots.has(key)) {
      warnedSlots.add(key)
      console.warn(`Outlet name "${name}" has no slot in ${owner}`)
    }
  }
  return context === undefined ? child : createElement(OutletValueContext.Provider, { value: context }, child)
}

export function useOutletContext<T = unknown>(): T {
  return useContext(OutletValueContext) as T
}

export function useLayoutSegments(slot?: string): string[] {
  const route = useContext(RouteContext)
  const entry = useContext(EntryContext)
  const trees = useContext(SlotsContext)?.trees
  if (!route) requireApp("useLayoutSegments", HAMUR_E4001)
  return useMemo(() => layoutSegments(route, entry, slot, trees), [route, entry, slot, trees])
}

export function useLayoutSegment(slot?: string): string | null {
  return useLayoutSegments(slot)[0] ?? null
}

export function useLayout(): { name: string | false; props: Record<string, unknown> } {
  const layout = useContext(LayoutContext)
  if (!layout) requireApp("useLayout", HAMUR_E4001)
  return layout
}
