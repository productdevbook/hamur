import { onMounted, onUnmounted } from "vue"
import type { RouterApi } from "hamur/adapter"
import { requireApp, pollInterval, startPoll } from "hamur/adapter"
import { HAMUR_E4104 } from "../diagnostics/HAMUR_E4104.ts"
import { heldRouter } from "./held-router.ts"

export function useRouter(): RouterApi {
  const router = heldRouter()
  if (!router) requireApp("useRouter", HAMUR_E4104)
  return router
}

export function usePoll(ms: number, options: { keys?: string[] } = {}): void {
  pollInterval(ms)
  const router = useRouter()
  let stop: (() => void) | undefined
  onMounted(() => (stop = startPoll(ms, () => (options.keys ? router.refresh(options.keys) : router.refresh()))))
  onUnmounted(() => stop?.())
}
