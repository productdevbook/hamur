import type { ComputedRef } from "vue"
import { computed, inject } from "vue"
import { linkPending } from "hamur/adapter"
import { BaseURLKey, LinkHrefKey, NavigationKey } from "../keys.ts"

/** Inside a `Link`'s slot, whether a navigation to that link is in flight; `pending` is false anywhere else. */
export function useLinkStatus(): { pending: ComputedRef<boolean> } {
  const href = inject(LinkHrefKey, null)
  const navigation = inject(NavigationKey, null)
  const baseURL = inject(BaseURLKey, "/")
  return {
    pending: computed(() => href !== null && navigation !== null && linkPending(href.value, navigation.value, baseURL)),
  }
}
