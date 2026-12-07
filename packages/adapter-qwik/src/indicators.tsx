import { component$, useContext, useId, useServerData, useSignal, useTask$ } from "@qwik.dev/core"
import {
  ANNOUNCER_ASSERTIVE_ID,
  ANNOUNCER_POLITE_ID,
  ROUTE_ANNOUNCER_ID,
  announcerRole,
  createRouteAnnouncer,
} from "hamur/adapter"
import type { ClientContext, ComponentRenderContext, RenderContext, RouteAnnouncerPoliteness } from "hamur/adapter"
import { startedClientContext } from "./client-context.ts"
import { HAMUR_QWIK } from "./context.ts"
import { ANNOUNCER, LOADING_INDICATOR, ROUTE_ANNOUNCER, ROUTE_ANNOUNCER_CLAIM } from "./widgets.ts"

type Context = RenderContext | ClientContext | ComponentRenderContext

/** The props of `LoadingIndicator`; `estimatedProgress` of the other adapters is a function, which the server cannot hand to the browser. */
export interface LoadingIndicatorProps {
  color?: string
  errorColor?: string
  height?: number
  duration?: number
  throttle?: number
}

const text = (value: number | string | undefined) => (value === undefined ? undefined : String(value))

/** The bar of the navigation in flight; Hamur's client paints it from its first navigation on, with no Qwik code. */
export const LoadingIndicator = component$((props: LoadingIndicatorProps) => (
  <div
    {...{ [LOADING_INDICATOR]: "" }}
    aria-hidden="true"
    data-color={props.color}
    data-error-color={props.errorColor}
    data-height={text(props.height)}
    data-duration={text(props.duration)}
    data-throttle={text(props.throttle)}
  />
))

/** A `RouteAnnouncer` that leaves the page in the browser gives its claim to the next one waiting. */
function releaseClaim(key: string): void {
  const started = startedClientContext()
  if (started) createRouteAnnouncer(started.app).release(key)
}

export interface RouteAnnouncerProps {
  /** Pins the region's `aria-live` and `role`, over the configured one and the one `set` gives. */
  politeness?: RouteAnnouncerPoliteness
  class?: string
  style?: string
}

/**
 * The live region that announces each client navigation. The first one rendered holds the id and speaks; any other renders
 * an inert element. Hamur's client writes its text, with no Qwik code.
 */
export const RouteAnnouncer = component$((props: RouteAnnouncerProps) => {
  const app = useContext(HAMUR_QWIK, null)
  const ctx = useServerData<Context>("hamur") ?? startedClientContext()
  const key = useId()
  const promoted = useSignal(0)
  const store = ctx && createRouteAnnouncer(ctx.app)
  const owner = store ? store.claim(key, () => void promoted.value++) : true
  void promoted.value
  useTask$(({ cleanup }) => cleanup(() => releaseClaim(key)))
  const live = props.politeness ?? (ctx?.app.config.routeAnnouncer || undefined)?.politeness ?? "polite"
  return (
    <div
      id={owner ? ROUTE_ANNOUNCER_ID : undefined}
      aria-live={owner ? live : "off"}
      aria-atomic="true"
      role={owner ? announcerRole(live) : undefined}
      class={props.class}
      style={props.style}
      {...(owner && app ? { [ROUTE_ANNOUNCER]: props.politeness ?? "", [ROUTE_ANNOUNCER_CLAIM]: key } : {})}
    />
  )
})

/** The two regions of the page announcer, polite and assertive; Hamur's client writes their text, with no Qwik code. */
export const Announcer = component$(() => (
  <>
    <div id={ANNOUNCER_POLITE_ID} aria-live="polite" aria-atomic="true" role="status" {...{ [ANNOUNCER]: "polite" }} />
    <div
      id={ANNOUNCER_ASSERTIVE_ID}
      aria-live="assertive"
      aria-atomic="true"
      role="alert"
      {...{ [ANNOUNCER]: "assertive" }}
    />
  </>
))
