import { useEffect, useRef } from "preact/hooks"
import type { NavigateOptions, CheckedTarget } from "hamur/adapter"
import type { RouteLocation } from "hamur/app"
import { navigateTo, redirect } from "hamur/app"

const isServer = typeof window === "undefined"

export interface NavigateProps<T extends string = string> {
  to: CheckedTarget<T, false> | RouteLocation
  replace?: boolean
  /** Navigation state kept in the history entry; the target reads it as `useRoute().state`. A first request is answered with a 302, which carries none. */
  state?: NavigateOptions["state"]
}

/** Navigates to `to` once after mount; during SSR it throws the redirect `navigateTo` throws there. */
export function Navigate<T extends string = string>({ to, replace, state }: NavigateProps<T>): null {
  const target = to as string | RouteLocation
  if (isServer) throw redirect<string>(target)
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    void navigateTo<string>(target, { replace, state })
  }, [])
  return null
}
