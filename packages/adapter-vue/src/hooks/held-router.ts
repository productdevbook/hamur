import { inject } from "vue"
import type { RouterApi } from "hamur/adapter"
import { routerFrom } from "hamur/adapter"
import { RouterKey } from "../keys.ts"

export function heldRouter(): RouterApi | null {
  const held = inject(RouterKey, null)
  return held && routerFrom(held)
}
