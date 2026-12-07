import { createContextId } from "@qwik.dev/core"
import type { HamurQwikStore } from "./store.ts"

export const HAMUR_QWIK = createContextId<HamurQwikStore>("hamur-qwik")

/** The index in the store's tree of the level a component renders in; `Outlet` renders the next one. */
export const HAMUR_LEVEL = createContextId<{ index: number }>("hamur-qwik-level")
