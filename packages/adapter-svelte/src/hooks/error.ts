import { getContext } from "svelte"
import type { ErrorPageProps } from "hamur/app"
import type { RouteError } from "hamur/adapter"
import { ERROR_KEY, errorOf, useAppState } from "../contexts.ts"

export function useError(): { readonly value: RouteError | undefined }
export function useError(): { readonly value: ErrorPageProps | undefined } {
  const read = useAppState("useError")
  const own = getContext<ErrorPageProps | undefined>(ERROR_KEY)
  return {
    get value() {
      return own ?? errorOf(read())
    },
  }
}
