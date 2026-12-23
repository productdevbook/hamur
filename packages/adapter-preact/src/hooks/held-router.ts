import { useContext } from "preact/hooks"
import type { RouterApi } from "hamur/adapter"
import { routerFrom } from "hamur/adapter"
import { RouterContext } from "../contexts.ts"

export function useHeldRouter(): RouterApi | null {
  const held = useContext(RouterContext)
  return held && routerFrom(held)
}
