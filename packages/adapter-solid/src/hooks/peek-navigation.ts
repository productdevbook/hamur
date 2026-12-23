import type { Accessor } from "solid-js"
import { createSignal, onSettled, untrack } from "solid-js"
import type { NavigationState } from "hamur/adapter"
import { useAppState } from "../contexts.ts"

/** `useNavigation()`, or with `peeked` the same state read without counting as a read of `pending`. */
export function navigationSignal(peeked: boolean): Accessor<NavigationState> {
  const navigation = untrack(useAppState("useNavigation")).navigation
  const read = () => (peeked && navigation.peek?.()) || navigation.get()
  const [value, setValue] = createSignal(read())
  onSettled(() => {
    setValue(read)
    return navigation.subscribe(() => setValue(read))
  })
  return value
}
