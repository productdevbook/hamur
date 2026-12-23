import type { NavigationState } from "hamur/adapter"
import { useNavigationOf } from "./peek-navigation.ts"

export function useNavigation(): NavigationState {
  return useNavigationOf(false)
}
