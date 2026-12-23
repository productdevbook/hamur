import { createSubscriber } from "svelte/reactivity"
import type {
  AnnouncerActions,
  AnnouncerPoliteness,
  AnnouncerState,
  RouteAnnouncerActions,
  RouteAnnouncerState,
} from "hamur/adapter"
import { createRouteAnnouncer, createAnnouncer, announcerActions } from "hamur/adapter"
import { useHeldApp } from "./held-app.ts"

export function useRouteAnnouncer(): RouteAnnouncerState & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useHeldApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const read = <K extends keyof RouteAnnouncerState>(key: K): RouteAnnouncerState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get message() {
      return read("message")
    },
    get politeness() {
      return read("politeness")
    },
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): Pick<
  AnnouncerState,
  "message" | "politeness"
> &
  AnnouncerActions {
  const store = createAnnouncer(useHeldApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const read = <K extends "message" | "politeness">(key: K): AnnouncerState[K] => {
    subscribe()
    return store.get()[key]
  }
  return {
    get message() {
      return read("message")
    },
    get politeness() {
      return read("politeness")
    },
    ...announcerActions(store, politeness),
  }
}
