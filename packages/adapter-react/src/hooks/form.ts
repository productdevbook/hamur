import type { ReactNode } from "react"
import { createElement, useContext, useLayoutEffect, useMemo, useRef } from "react"
import type { FormSubmitArgs, RouteLocation } from "hamur/app"
import { enhance } from "hamur/app"
import { assertFormMethod, createFormStatus, functionFormAction, runFunctionForm, formAttributes } from "hamur/adapter"
import { AppContextContext, FormStatusContext, HrefContext, RouteContext } from "../contexts.ts"
import { useHeldRouter } from "./held-router.ts"

interface FormBaseProps extends Record<string, unknown> {
  encType?: "application/x-www-form-urlencoded" | "multipart/form-data"
  replace?: boolean
  reset?: boolean
  reloadDocument?: boolean
  refresh?: boolean
  /** With a server function: the store of `useAction(fn, { instance })` this form belongs to. */
  instance?: string | number
  restore?: boolean
  /** `false` keeps the scroll position for the navigation the form starts. */
  scroll?: boolean
  /** `true` leaves the focus where it is. */
  keepFocus?: boolean
  /** `true` or `{ types }` runs this navigation in a view transition, `false` turns it off. */
  viewTransition?: boolean | { types: readonly string[] }
  onSubmit?: (args: FormSubmitArgs) => void
  children?: ReactNode
}

export type FormProps<N extends string = string> = FormBaseProps &
  /** A server function posts to this page with `?_fn=<id>`. */
  (
    | { action: ((...args: never[]) => unknown) & { readonly url: string }; method?: "post" }
    | { action?: string | (RouteLocation & { name: N }); method?: "get" }
  )

export function Form<N extends string = string>({
  action,
  method,
  encType,
  replace,
  reset,
  reloadDocument,
  refresh,
  instance,
  restore,
  scroll,
  keepFocus,
  viewTransition,
  onSubmit,
  children,
  ...rest
}: FormProps<N>) {
  assertFormMethod(action, method)
  const route = useContext(RouteContext)
  const href = useContext(HrefContext)
  const element = useRef<HTMLFormElement>(null)
  const callback = useRef(onSubmit)
  callback.current = onSubmit
  const status = useMemo(createFormStatus, [])
  const app = useContext(AppContextContext)
  const router = useHeldRouter()
  const fn = typeof action === "function" ? action : undefined
  useLayoutEffect(
    () =>
      enhance(element.current!, {
        onSubmit: (args) => callback.current?.(args),
        ...(fn && app
          ? {
              call: (input: Record<string, unknown>, formData: FormData) => {
                status.submitted(formData)
                return runFunctionForm(
                  app,
                  fn as never,
                  input,
                  formData,
                  () => router?.refresh() ?? Promise.resolve(),
                  status,
                  { refresh, instance },
                )
              },
            }
          : {}),
      }),
    [status, fn, app, router, refresh, instance],
  )
  const page = route ? route.fullPath.replace(/#.*$/, "") : undefined
  const target =
    typeof action === "function"
      ? functionFormAction(action as never, href(page ?? "/"), instance)
      : action !== undefined
        ? href(action as string | RouteLocation)
        : page !== undefined
          ? href(page)
          : undefined
  return createElement(
    FormStatusContext.Provider,
    { value: status },
    createElement(
      "form",
      {
        ...rest,
        ref: element,
        method: fn ? "post" : "get",
        action: target,
        encType,
        "data-hamur-form": "",
        "data-hamur-replace": replace ? "" : undefined,
        "data-hamur-reset": reset ? "" : undefined,
        "data-hamur-reload": reloadDocument ? "" : undefined,
        "data-hamur-refresh": refresh === false ? "false" : undefined,
        "data-hamur-restore": restore === false ? "false" : undefined,
        ...formAttributes({ scroll, keepFocus, viewTransition }),
      },
      children,
    ),
  )
}
