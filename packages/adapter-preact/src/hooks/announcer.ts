import type { ComponentChildren, CSSProperties } from "preact"
import { Fragment, createElement } from "preact"
import { useEffect, useId, useMemo, useRef, useState as useLocalState } from "preact/hooks"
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
  const [state, setState] = useLocalState(store.get())
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  return { ...state, set: store.set, polite: store.polite, assertive: store.assertive }
}

export function RouteAnnouncer({
  politeness,
  class: className,
  style,
}: {
  politeness?: RouteAnnouncerPoliteness
  class?: string
  style?: CSSProperties | string
  children?: ComponentChildren
}) {
  const store = createRouteAnnouncer(useHeldApp())
  const { message, politeness: current } = useRouteAnnouncer()
  const element = useRef<HTMLDivElement>(null)
  const key = useId()
  const [, setTick] = useLocalState(0)
  const owner = store.claim(key, () => setTick((count) => count + 1))
  const styled = !!className || !!style
  useEffect(() => () => store.release(key), [store, key])
  useEffect(() => (owner ? store.mount() : undefined), [store, owner])
  useEffect(() => {
    if (owner && !styled && element.current) hideAnnouncer(element.current)
  }, [owner, styled])
  if (!owner) return createElement("div", { "aria-live": "off", "aria-atomic": "true" })
  const live = politeness ?? current
  return createElement(
    "div",
    {
      ref: element,
      id: ROUTE_ANNOUNCER_ID,
      "aria-live": live,
      "aria-atomic": "true",
      role: announcerRole(live),
      class: className,
      style,
    },
    message,
  )
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): Pick<
  AnnouncerState,
  "message" | "politeness"
> &
  AnnouncerActions {
  const store = createAnnouncer(useHeldApp())
  const [state, setState] = useLocalState(store.get())
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
  const actions = useMemo(() => announcerActions(store, politeness), [store, politeness])
  return { message: state.message, politeness: state.politeness, ...actions }
}

export function Announcer() {
  const store = createAnnouncer(useHeldApp())
  const [{ regions }, setState] = useLocalState(store.get())
  const polite = useRef<HTMLDivElement>(null)
  const assertive = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setState(store.get())
    return store.subscribe(() => setState(store.get()))
  }, [store])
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
