import type { Accessor } from "solid-js"
import { createSignal, onSettled } from "solid-js"
import { isOnline, subscribeOnline } from "hamur/adapter"

export function useOnline(): Accessor<boolean> {
  const [online, setOnline] = createSignal(true)
  onSettled(() => {
    setOnline(isOnline())
    return subscribeOnline(setOnline)
  })
  return online
}
