import { type Component, createContextId } from "@qwik.dev/core"

export interface HamurQwikStore {
  tree: Component[]
  path: string
}

export const HAMUR_QWIK = createContextId<HamurQwikStore>("hamur-qwik")
