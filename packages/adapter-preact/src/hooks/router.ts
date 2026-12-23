import { useEffect, useRef } from "preact/hooks"
import type { RouterApi } from "hamur/adapter"
import { requireApp, pollInterval, startPoll } from "hamur/adapter"
import { HAMUR_E4401 } from "../diagnostics/HAMUR_E4401.ts"
import { useHeldRouter } from "./held-router.ts"

export function useRouter(): RouterApi {
  const router = useHeldRouter()
  if (!router) requireApp("useRouter", HAMUR_E4401)
  return router
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const current = useRouter()
  const router = useRef(current)
  router.current = current
  const keys = useRef(options.keys)
  keys.current = options.keys
  useEffect(
    () => startPoll(ms, () => (keys.current ? router.current.refresh(keys.current) : router.current.refresh())),
    [ms],
  )
}
