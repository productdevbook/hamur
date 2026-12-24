import type { Accessor } from "solid-js"
import { createSignal, onSettled } from "solid-js"
import type { CookieRef, UseCookieOptions } from "hamur/app"
import { useCookie as useCookieRef } from "hamur/app"
import { useHeldApp } from "./held-app.ts"

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & { default: () => T },
): [Accessor<T>, (next: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app">,
): [Accessor<T | undefined>, (next: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> = {},
): [Accessor<T | undefined>, (next: T | undefined) => void] {
  const cookie: CookieRef<T> = useCookieRef<T>(name, { ...options, app: useHeldApp() })
  const [value, setValue] = createSignal<T | undefined>(cookie.get() as Exclude<T, Function> | undefined)
  onSettled(() => {
    setValue(() => cookie.get())
    return cookie.subscribe((next) => setValue(() => next))
  })
  return [value, (next) => cookie.set(next)]
}
