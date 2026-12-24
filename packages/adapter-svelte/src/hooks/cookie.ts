import { createSubscriber } from "svelte/reactivity"
import type { UseCookieOptions } from "hamur/app"
import { useCookie as useCookieRef } from "hamur/app"
import { useHeldApp } from "./held-app.ts"

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & { default: () => T },
): { value: T }
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app">,
): { value: T | undefined }
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> = {},
): { value: T | undefined } {
  const cookie = useCookieRef<T>(name, { ...options, app: useHeldApp() })
  const subscribe = createSubscriber((update) => cookie.subscribe(() => update()))
  return {
    get value() {
      subscribe()
      return cookie.get()
    },
    set value(next: T | undefined) {
      cookie.set(next)
    },
  }
}
