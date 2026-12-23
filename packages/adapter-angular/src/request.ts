import {
  DestroyRef,
  afterNextRender,
  assertInInjectionContext,
  computed,
  inject,
  signal,
  type Signal,
  type WritableSignal,
} from "@angular/core"
import {
  APP_UPDATE_OFF,
  createAppUpdate,
  isOnline,
  pollInterval,
  runtimeConfigOf,
  siteConfigOf,
  startPoll,
  subscribeOnline,
  whenAppReady,
  wholeApp,
} from "hamur/adapter"
import type { AppUpdateActions, AppUpdateState } from "hamur/adapter"
import {
  reportWebVitals,
  setResponseStatus as setResponseStatusOf,
  usePreviewMode as previewModeOf,
  useRequestEvent as requestEventOf,
  useRequestFetch as requestFetchOf,
  useRequestHeader as requestHeaderOf,
  useRequestHeaders as requestHeadersOf,
  useRequestURL as requestURLOf,
  useResponseHeader as responseHeaderOf,
} from "hamur/app"
import type {
  $Fetch,
  AppContext,
  AppHooks,
  ClientRuntimeConfig,
  PreviewMode,
  SiteConfig,
  WebVitalMetric,
} from "hamur/app"
import type { HamurEvent } from "hamur/server"
import { HAMUR_APP, HAMUR_ROUTER, required } from "./context.ts"
import { writableOf } from "./state.ts"

const appOf = (name: string): AppContext => required(HAMUR_APP, name)

export function injectApp(): AppContext {
  assertInInjectionContext(injectApp)
  return wholeApp(appOf("injectApp"))
}

export function injectRuntimeConfig(): ClientRuntimeConfig {
  assertInInjectionContext(injectRuntimeConfig)
  return runtimeConfigOf(appOf("injectRuntimeConfig"))
}

export function injectSiteConfig(): SiteConfig {
  assertInInjectionContext(injectSiteConfig)
  return siteConfigOf(appOf("injectSiteConfig"))
}

/** A hook of the app, removed when the component is destroyed. */
export function injectRuntimeHook<K extends keyof AppHooks>(name: K, fn: AppHooks[K]): void {
  assertInInjectionContext(injectRuntimeHook)
  inject(DestroyRef).onDestroy(wholeApp(appOf("injectRuntimeHook")).hooks.hook(name, fn))
}

export function injectReportWebVitals(fn: (metric: WebVitalMetric) => void | Promise<void>): void {
  assertInInjectionContext(injectReportWebVitals)
  inject(DestroyRef).onDestroy(reportWebVitals(appOf("injectReportWebVitals"), fn))
}

export function onAppReady(fn: () => void | Promise<unknown>): void {
  assertInInjectionContext(onAppReady)
  whenAppReady(appOf("onAppReady"), fn)
}

/** Preview mode: enabled by the payload's `draft` or by `?preview=true` on the first URL. */
export function injectPreviewMode(): PreviewMode {
  assertInInjectionContext(injectPreviewMode)
  return previewModeOf(appOf("injectPreviewMode"))
}

export function injectRequestEvent(): HamurEvent | undefined {
  assertInInjectionContext(injectRequestEvent)
  return requestEventOf(appOf("injectRequestEvent"))
}

export function injectRequestHeaders(names?: readonly string[]): Record<string, string> {
  assertInInjectionContext(injectRequestHeaders)
  return requestHeadersOf(appOf("injectRequestHeaders"), names)
}

export function injectRequestHeader(name: string): string | undefined {
  assertInInjectionContext(injectRequestHeader)
  return requestHeaderOf(appOf("injectRequestHeader"), name)
}

export function injectRequestURL(): URL {
  assertInInjectionContext(injectRequestURL)
  return requestURLOf(appOf("injectRequestURL"))
}

export function injectRequestFetch(): $Fetch {
  assertInInjectionContext(injectRequestFetch)
  return requestFetchOf(appOf("injectRequestFetch"))
}

/** Sets the status of the page's answer; does nothing in the browser. */
export function setResponseStatus(status: number, statusText?: string): void {
  assertInInjectionContext(setResponseStatus)
  setResponseStatusOf(appOf("setResponseStatus"), status, statusText)
}

/** A header of the page's answer; a write sets it, `undefined` removes it. */
export function injectResponseHeader(name: string): WritableSignal<string | undefined> {
  assertInInjectionContext(injectResponseHeader)
  const header = responseHeaderOf(appOf("injectResponseHeader"), name)
  const read = signal<string | undefined>(header.get())
  return writableOf(read, (value) => {
    header.set(value)
    read.set(header.get())
  })
}

/** `true` until the browser reports otherwise; set after the first render, so the server's HTML and the hydration agree. */
export function injectOnline(): Signal<boolean> {
  assertInInjectionContext(injectOnline)
  const online = signal(true)
  const destroy = inject(DestroyRef)
  afterNextRender(() => {
    online.set(isOnline())
    destroy.onDestroy(subscribeOnline((value) => online.set(value)))
  })
  return online.asReadonly()
}

/** `refresh({ keys })` every `ms` while the document is visible, from the first render until the component is destroyed. */
export function injectPoll(ms: number, options: { keys?: string[] } = {}): void {
  assertInInjectionContext(injectPoll)
  pollInterval(ms)
  const router = required(HAMUR_ROUTER, "injectPoll")
  const destroy = inject(DestroyRef)
  afterNextRender(() =>
    destroy.onDestroy(startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh()))),
  )
}

export function injectAppUpdate(): { [K in keyof AppUpdateState]: Signal<AppUpdateState[K]> } & AppUpdateActions {
  assertInInjectionContext(injectAppUpdate)
  const store = createAppUpdate(appOf("injectAppUpdate"))
  const state = signal<AppUpdateState>(APP_UPDATE_OFF)
  const destroy = inject(DestroyRef)
  afterNextRender(() => {
    state.set(store.get())
    destroy.onDestroy(store.subscribe(() => state.set(store.get())))
  })
  return {
    available: computedOf(state, "available"),
    buildId: computedOf(state, "buildId"),
    time: computedOf(state, "time"),
    check: store.check,
  }
}

function computedOf<K extends keyof AppUpdateState>(state: Signal<AppUpdateState>, key: K): Signal<AppUpdateState[K]> {
  return computed(() => state()[key])
}
