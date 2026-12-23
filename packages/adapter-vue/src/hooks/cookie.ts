import type { Ref } from "vue"
import { customRef, getCurrentScope, hasInjectionContext, inject, onScopeDispose, reactive, watch } from "vue"
import { DiagnosticError } from "hamur/adapter"
import type { UseCookieOptions } from "hamur/app"
import { useCookie as cookieOf } from "hamur/app"
import { AppKey } from "../keys.ts"
import { HAMUR_E4106 } from "../diagnostics/HAMUR_E4106.ts"

export interface UseCookieWatchOptions {
  /** `true` (default): a change inside an object value writes the cookie; `"shallow"`: only `.value = …` writes; `false`: nothing writes, `.value = …` is kept in the ref only. */
  watch?: boolean | "shallow"
}

export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & UseCookieWatchOptions & { default: () => T },
): Ref<T>
export function useCookie<T = string>(
  name: string,
  options?: Omit<UseCookieOptions<T>, "app"> & UseCookieWatchOptions,
): Ref<T | undefined>
export function useCookie<T = string>(
  name: string,
  options: Omit<UseCookieOptions<T>, "app"> & UseCookieWatchOptions = {},
): Ref<T | undefined> {
  const app = hasInjectionContext() ? inject(AppKey, null) : null
  if (!app && typeof document === "undefined") throw new DiagnosticError(HAMUR_E4106, { name })
  const { watch: mode = true, ...rest } = options
  const cookie = cookieOf<T>(name, { ...rest, ...(app ? { app } : {}) })
  const encode = (value: T | undefined): string | undefined => {
    if (value === undefined) return undefined
    try {
      return rest.encode ? rest.encode(value) : JSON.stringify(value)
    } catch {
      return undefined
    }
  }
  let seen: T | undefined
  let baseline: string | undefined
  let local: { value: T | undefined } | undefined
  const ref = customRef<T | undefined>((track, trigger) => {
    if (getCurrentScope())
      onScopeDispose(
        cookie.subscribe(() => {
          local = undefined
          trigger()
        }),
      )
    return {
      get() {
        track()
        if (local) return local.value
        const value = cookie.get()
        if (value !== seen) {
          seen = value
          baseline = encode(value)
        }
        return mode === true && typeof value === "object" && value !== null ? (reactive(value) as T) : value
      },
      set(value) {
        if (mode === false) {
          local = { value }
          trigger()
        } else cookie.set(value)
      },
    }
  })
  if (mode === true && getCurrentScope())
    watch(
      ref,
      () => {
        const value = cookie.get()
        const now = encode(value)
        if (now === baseline) return
        baseline = now
        cookie.set(value)
      },
      { deep: true },
    )
  return ref
}
