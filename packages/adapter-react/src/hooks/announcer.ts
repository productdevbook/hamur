import type { CSSProperties, ReactNode } from "react"
import { Fragment, createElement, useEffect, useId, useMemo, useReducer, useRef, useSyncExternalStore } from "react"
import type {
  AnnouncerActions,
  AnnouncerPoliteness,
  AnnouncerState,
  RouteAnnouncerActions,
  RouteAnnouncerPoliteness,
  RouteAnnouncerState,
} from "hamur/adapter"
import {
  createRouteAnnouncer,
  createAnnouncer,
  announcerActions,
  announcerRole,
  hideAnnouncer,
  ROUTE_ANNOUNCER_ID,
  ANNOUNCER_POLITE_ID,
  ANNOUNCER_ASSERTIVE_ID,
} from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useHeldApp())
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  return { ...state, set: store.set, polite: store.polite, assertive: store.assertive }
}

export function RouteAnnouncer({
  politeness,
  className,
  style,
}: {
  politeness?: RouteAnnouncerPoliteness
  className?: string
  style?: CSSProperties
}): ReactNode {
  const store = createRouteAnnouncer(useHeldApp())
  const state = useSyncExternalStore(store.subscribe, store.get, store.get)
  const element = useRef<HTMLDivElement>(null)
  const key = useId()
  const [, promote] = useReducer((count: number) => count + 1, 0)
  const owner = store.claim(key, promote)
  const styled = !!className || !!style
  useEffect(() => () => store.release(key), [store, key])
  useEffect(() => (owner ? store.mount() : undefined), [store, owner])
  useEffect(() => {
    if (owner && !styled && element.current) hideAnnouncer(element.current)
  }, [owner, styled])
  if (!owner) return createElement("div", { "aria-live": "off", "aria-atomic": "true" })
  const live = politeness ?? state.politeness
  return createElement(
    "div",
    {
      ref: element,
      id: ROUTE_ANNOUNCER_ID,
      "aria-live": live,
      "aria-atomic": "true",
      role: announcerRole(live),
      className,
      style,
    },
    state.message,
  )
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): Pick<
  AnnouncerState,
  "message" | "politeness"
> &
  AnnouncerActions {
  const store = createAnnouncer(useHeldApp())
  const { message, politeness: last } = useSyncExternalStore(store.subscribe, store.get, store.get)
  const actions = useMemo(() => announcerActions(store, politeness), [store, politeness])
  return { message, politeness: last, ...actions }
}

export function Announcer(): ReactNode {
  const store = createAnnouncer(useHeldApp())
  const { regions } = useSyncExternalStore(store.subscribe, store.get, store.get)
  const polite = useRef<HTMLDivElement>(null)
  const assertive = useRef<HTMLDivElement>(null)
  useEffect(() => store.mount(), [store])
  useEffect(() => {
    for (const element of [polite.current, assertive.current]) if (element) hideAnnouncer(element)
  }, [])
  return createElement(
    Fragment,
    null,
    createElement(
      "div",
      { ref: polite, id: ANNOUNCER_POLITE_ID, "aria-live": "polite", "aria-atomic": "true", role: "status" },
      regions.polite,
    ),
    createElement(
      "div",
      { ref: assertive, id: ANNOUNCER_ASSERTIVE_ID, "aria-live": "assertive", "aria-atomic": "true", role: "alert" },
      regions.assertive,
    ),
  )
}
