import { onSettled } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { NavigateOptions, CheckedTarget } from "hamur/adapter"
import type { RouteLocation } from "hamur/app"
import { navigateTo, redirect } from "hamur/app"

export interface NavigateProps<T extends string = string> {
  to: CheckedTarget<T, false> | RouteLocation
  replace?: boolean
  /** Navigation state kept in the history entry; the target reads it as `useRoute().state`. A first request is answered with a 302, which carries none. */
  state?: NavigateOptions["state"]
}

/** Navigates to `to` once after mount; during SSR it throws the redirect `navigateTo` throws there. */
export function Navigate<T extends string = string>(props: NavigateProps<T>): JSX.Element {
  if (typeof document === "undefined") throw redirect<string>(props.to as string | RouteLocation)
  onSettled(
    () => void navigateTo<string>(props.to as string | RouteLocation, { replace: props.replace, state: props.state }),
  )
  return null
}
