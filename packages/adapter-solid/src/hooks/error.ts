import type { Accessor } from "solid-js"
import { useContext } from "solid-js"
import type { ErrorPageProps } from "hamur/app"
import type { RouteError } from "hamur/adapter"
import { ErrorScope, errorOf, useAppState } from "../contexts.ts"

export function useError(): Accessor<RouteError | undefined>
export function useError(): Accessor<ErrorPageProps | undefined> {
  const state = useAppState("useError")
  const own = useContext(ErrorScope)
  return () => own ?? errorOf(state())
}
