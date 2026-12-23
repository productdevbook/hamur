import type { Accessor } from "solid-js"
import type { NavigationState } from "hamur/adapter"
import { navigationSignal } from "./peek-navigation.ts"

export function useNavigation(): Accessor<NavigationState> {
  return navigationSignal(false)
}
