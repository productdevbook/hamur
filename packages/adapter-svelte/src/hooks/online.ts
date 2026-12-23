import { onMount } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import { isOnline, subscribeOnline } from "hamur/adapter"

export function useOnline(): { readonly value: boolean } {
  let mounted = false
  const subscribe = createSubscriber((update) => {
    mounted = true
    update()
    return subscribeOnline(() => update())
  })
  onMount(() => void (mounted = true))
  return {
    get value() {
      subscribe()
      return mounted ? isOnline() : true
    },
  }
}
