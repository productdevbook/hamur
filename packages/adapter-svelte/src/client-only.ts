import type { Snippet } from "svelte"

/** The context `ClientOnly` sets; a client-only component below renders its `fallback` while its chunk loads. */
export const CLIENT_ONLY = Symbol("hamur.clientOnly")

export interface ClientOnlyScope {
  readonly fallback: Snippet | undefined
}
