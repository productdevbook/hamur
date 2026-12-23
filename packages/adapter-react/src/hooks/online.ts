import { useSyncExternalStore } from "react"
import { isOnline, subscribeOnline } from "hamur/adapter"

const subscribeOnlineStore = (notify: () => void) => subscribeOnline(notify)

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnlineStore, isOnline, () => true)
}
