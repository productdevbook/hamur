import type { Accessor } from "solid-js"
import { createComponent, createEffect, createMemo, createSignal, onSettled } from "solid-js"
import type { JSX } from "@solidjs/web"
import type {
  AnnouncerActions,
  AnnouncerPoliteness,
  RouteAnnouncerActions,
  RouteAnnouncerPoliteness,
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
import { element, Div } from "./shared.ts"

export function useRouteAnnouncer(): {
  message: Accessor<string>
  politeness: Accessor<RouteAnnouncerPoliteness>
} & RouteAnnouncerActions {
  const store = createRouteAnnouncer(useHeldApp())
  const [state, setState] = createSignal(store.get())
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  return {
    message: () => state().message,
    politeness: () => state().politeness,
    set: store.set,
    polite: store.polite,
    assertive: store.assertive,
  }
}

export function RouteAnnouncer(props: {
  politeness?: RouteAnnouncerPoliteness
  class?: string
  style?: string | JSX.CSSProperties
}): JSX.Element {
  const store = createRouteAnnouncer(useHeldApp())
  const announcer = useRouteAnnouncer()
  const key = {}
  const [tick, setTick] = createSignal(0)
  const owner = createMemo(() => (tick(), store.claim(key, () => setTick((count) => count + 1))))
  const live = () => props.politeness ?? announcer.politeness()
  let element: HTMLElement | undefined
  onSettled(() => () => store.release(key))
  createEffect(
    () => (owner() ? !props.class && !props.style : undefined),
    (hide) => {
      if (hide === undefined) return
      if (hide && element) hideAnnouncer(element)
      return store.mount()
    },
  )
  return createComponent(Div, {
    get id() {
      return owner() ? ROUTE_ANNOUNCER_ID : undefined
    },
    get "aria-live"() {
      return owner() ? live() : "off"
    },
    "aria-atomic": "true",
    get role() {
      return owner() ? announcerRole(live()) : undefined
    },
    ...(props.class === undefined ? {} : { class: props.class }),
    ...(props.style === undefined ? {} : { style: props.style }),
    get children() {
      return owner() ? announcer.message() : ""
    },
    ref: (node: HTMLElement) => (element = node),
  })
}

export function useAnnouncer({ politeness = "polite" }: { politeness?: AnnouncerPoliteness } = {}): {
  message: Accessor<string>
  politeness: Accessor<AnnouncerPoliteness>
} & AnnouncerActions {
  const store = createAnnouncer(useHeldApp())
  const [state, setState] = createSignal(store.get())
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  return {
    message: () => state().message,
    politeness: () => state().politeness,
    ...announcerActions(store, politeness),
  }
}

export function Announcer(): JSX.Element {
  const store = createAnnouncer(useHeldApp())
  const [state, setState] = createSignal(store.get())
  const elements: HTMLElement[] = []
  onSettled(() => {
    setState(() => store.get())
    return store.subscribe(() => setState(() => store.get()))
  })
  onSettled(() => {
    for (const element of elements) hideAnnouncer(element)
    return store.mount()
  })
  const region = (id: string, kind: "polite" | "assertive") =>
    createComponent(Div, {
      id,
      "aria-live": kind,
      "aria-atomic": "true",
      role: kind === "polite" ? "status" : "alert",
      get children() {
        return state().regions[kind]
      },
      ref: (node: HTMLElement) => void elements.push(node),
    })
  return [region(ANNOUNCER_POLITE_ID, "polite"), region(ANNOUNCER_ASSERTIVE_ID, "assertive")] as unknown as JSX.Element
}
