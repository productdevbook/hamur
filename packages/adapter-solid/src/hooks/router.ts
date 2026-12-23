import { onSettled } from "solid-js"
import type { RouterApi } from "hamur/adapter"
import { pollInterval, startPoll, routerFrom } from "hamur/adapter"
import { useAppState } from "../contexts.ts"

export function useRouter(): RouterApi {
  const state = useAppState("useRouter")
  return new Proxy({} as RouterApi, {
    get(_, name) {
      const router = routerFrom(state().router)
      const value = Reflect.get(router, name)
      return typeof value === "function" ? value.bind(router) : value
    },
  })
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const router = useRouter()
  onSettled(() => startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh())))
}
