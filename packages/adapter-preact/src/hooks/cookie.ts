import { useCallback, useContext, useEffect, useMemo, useRef, useState as useLocalState } from "preact/hooks"
import type { UseCookieOptions } from "hamur/app"
import { useCookie as cookieOf } from "hamur/app"
import { AppContextContext } from "../contexts.ts"

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & { default: () => T },
): [T, (value: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app">,
): [T | undefined, (value: T | undefined) => void]
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> = {},
): [T | undefined, (value: T | undefined) => void] {
  const app = useContext(AppContextContext)
  const live = useRef<UseCookieOptions<T>>({}).current
  for (const key of Object.keys(live)) delete live[key as keyof typeof live]
  Object.assign(live, options, app ? { app } : {})
  const cookie = useMemo(() => cookieOf<T>(name, live), [name, app])
  const [value, setValue] = useLocalState(() => cookie.get())
  useEffect(() => {
    setValue(() => cookie.get())
    return cookie.subscribe((next) => setValue(() => next))
  }, [cookie])
  const set = useCallback((next: T | undefined) => cookie.set(next), [cookie])
  return [value, set]
}
