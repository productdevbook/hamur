import type { Accessor } from "solid-js"
import { createMemo, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"
import { layoutOf, layoutSegments } from "hamur/adapter"
import { LevelContext, OutletValueContext, useAppState } from "../contexts.ts"
import { Outlet as OutletComponent } from "../context.ts"

export const Outlet = OutletComponent as (props?: { context?: unknown; name?: string }) => JSX.Element

export function useOutletContext<T = unknown>(): Accessor<T> {
  const value = useContext(OutletValueContext)
  return () => value?.() as T
}

export function useLayoutSegments(slot?: string): Accessor<string[]> {
  const state = useAppState("useLayoutSegments")
  const level = useContext(LevelContext)
  return createMemo(
    () => {
      const entry = level?.state().components[level.index]
      return layoutSegments(state().route, entry?.id, slot, entry?.outlets)
    },
    { equals: (a, b) => a.length === b.length && a.every((segment, index) => segment === b[index]) },
  )
}

export function useLayoutSegment(slot?: string): Accessor<string | null> {
  const segments = useLayoutSegments(slot)
  return () => segments()[0] ?? null
}

export function useLayout(): Accessor<{ name: string | false; props: Record<string, unknown> }> {
  const state = useAppState("useLayout")
  return createMemo(() => layoutOf(state()), { equals: (a, b) => a.name === b.name && a.props === b.props })
}
