import type { ShallowRef } from "vue"
import { inject } from "vue"
import type { NavigationState } from "hamur/adapter"
import { requireApp } from "hamur/adapter"
import { NavigationKey } from "../keys.ts"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"

export function useNavigation(): Readonly<ShallowRef<NavigationState>> {
  const navigation = inject(NavigationKey, null)
  if (!navigation) requireApp("useNavigation", HAMUR_E4104)
  return navigation
}
