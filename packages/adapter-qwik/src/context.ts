import { createContextId } from "@qwik.dev/core"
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
