import { useContext, useEffect, useState as useLocalState } from "preact/hooks"
import type { ErrorPageProps } from "hamur/app"
import type { RouteError } from "hamur/adapter"
import { ErrorContext } from "../contexts.ts"

export function useError(): RouteError | undefined
export function useError(): ErrorPageProps | undefined {
  const { store, initial } = useContext(ErrorContext)
  const [, setStored] = useLocalState(store?.get())
  useEffect(() => {
    if (!store) return
    setStored(store.get())
    return store.subscribe(() => setStored(store.get()))
  }, [store])
  return store?.get() ?? initial
}
