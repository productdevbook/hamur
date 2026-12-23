import { onMount } from "svelte"
import type { RouterApi } from "hamur/adapter"
import { pollInterval, startPoll, routerFrom } from "hamur/adapter"
import { useAppState } from "../contexts.ts"

export function useRouter(): RouterApi {
  const read = useAppState("useRouter")
  return new Proxy({} as RouterApi, {
    get(_, name) {
      const router = routerFrom(read().router)
      const value = Reflect.get(router, name)
      return typeof value === "function" ? value.bind(router) : value
    },
  })
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const router = useRouter()
  onMount(() => startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh())))
}
