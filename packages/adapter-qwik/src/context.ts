import { type JSXOutput, type Signal, createContextId } from "@qwik.dev/core"
import type { ErrorPageProps } from "hamur/app"
import type { QwikRouter } from "./router-api.tsx"
import type { HamurQwikStore, TreeStep } from "./store.ts"

export const HAMUR_QWIK = createContextId<HamurQwikStore>("hamur-qwik")

/** The level a component renders in: its index in the tree at `path` (the page's tree, or a named slot's); `Outlet` renders the next one. */
export const HAMUR_LEVEL = createContextId<{ index: number; path: TreeStep[] }>("hamur-qwik-level")

/** The `context` of the `Outlet` a component renders under, read by `useOutletContext()`. */
export const HAMUR_OUTLET_CONTEXT = createContextId<{ value: unknown }>("hamur-qwik-outlet-context")

/** The `href` of the `Link` whose children render, read by `useLinkStatus()`. */
export const HAMUR_LINK = createContextId<{ href: string }>("hamur-qwik-link")

export const HAMUR_ROUTER = createContextId<QwikRouter>("hamur-qwik-router")

/** The error a route boundary shows to the components below it, read by `useError()`, and the id it stands under, read by `useData(reads)`. */
export const HAMUR_ERROR = createContextId<{ value?: ErrorPageProps; id?: string }>("hamur-qwik-error")

/** The place of the nearest boundary above: its key, and how many boundaries directly inside it rendered so far. */
export const HAMUR_BOUNDARY = createContextId<{ key: string; next: number }>("hamur-qwik-boundary")

/** A signal and what the app knows of it: while the signal holds another value than `synced`, or `unsent` is set, the browser wrote it and the app has not been told. */
export interface SharedValue<T = unknown> {
  signal: Signal<T>
  synced: T
  unsent?: boolean
}

/** The one signal of each `useState` key and each `useCookie` name (a signed reader's apart), shared by every component that reads it. */
export const HAMUR_STATE = createContextId<{
  state: Map<string, SharedValue>
  cookies: Map<string, SharedValue>
}>("hamur-qwik-state")

/** The `fallback` of the nearest `ClientOnly` above, which a client-only component shows while its chunk loads. */
export const HAMUR_CLIENT_ONLY = createContextId<{ fallback: JSXOutput }>("hamur-qwik-client-only")
