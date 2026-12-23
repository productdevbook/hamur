import { useContext, useSyncExternalStore } from "react"
import type { ErrorPageProps } from "hamur/app"
import type { RouteError } from "hamur/adapter"
import { ErrorContext } from "../contexts.ts"
import { noopSubscribe } from "./shared.ts"

export function useError(): RouteError | undefined
export function useError(): ErrorPageProps | undefined {
  const { store, initial } = useContext(ErrorContext)
  return useSyncExternalStore(
    store ? store.subscribe : noopSubscribe,
    store ? () => store.get() ?? initial : () => initial,
    () => initial,
  )
}
