import { createComponent, merge, omit, onSettled, untrack, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"
import type { FormSubmitArgs, RouteLocation } from "hamur/app"
import { enhance } from "hamur/app"
import {
  assertFormMethod,
  createFormStatus,
  functionFormAction,
  runFunctionForm,
  formAttributes,
  routerFrom,
} from "hamur/adapter"
import { AppContext as AppStateContext, FormStatusContext, detachedHref } from "../contexts.ts"
import { element } from "./shared.ts"

const FormElement = element("form")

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
  children?: JSX.Element
}

export type FormProps<N extends string = string> = FormBaseProps &
  /** A server function posts to this page with `?_fn=<id>`. */
  (
    | { action: ((...args: never[]) => unknown) & { readonly url: string }; method?: "post" }
    | { action?: string | (RouteLocation & { name: N }); method?: "get" }
  )

export function Form<N extends string = string>(props: FormProps<N>): JSX.Element {
  const rest = omit(
    props,
    "action",
    "method",
    "encType",
    "replace",
    "reset",
    "reloadDocument",
    "refresh",
    "instance",
    "restore",
    "scroll",
    "keepFocus",
    "viewTransition",
    "onSubmit",
    "children",
  )
  assertFormMethod(props.action, props.method)
  const base = useContext(AppStateContext)
  let element: HTMLFormElement | undefined
  const status = createFormStatus()
  onSettled(() =>
    enhance(element!, {
      onSubmit: (args) => props.onSubmit?.(args),
      ...(typeof props.action === "function" && base
        ? {
            call: (input: Record<string, unknown>, formData: FormData) => {
              status.submitted(formData)
              return runFunctionForm(
                untrack(base).app,
                props.action as never,
                input,
                formData,
                () => routerFrom(untrack(base).router).refresh(),
                status,
                { refresh: props.refresh, instance: props.instance },
              )
            },
          }
        : {}),
    }),
  )
  const target = () => {
    const action = props.action
    if (typeof action === "function")
      return functionFormAction(
        action as never,
        base ? base().href(base().route.fullPath.replace(/#.*$/, "")) : "/",
        props.instance,
      )
    if (action !== undefined) return base ? base().href(action) : detachedHref(action)
    return base ? base().href(base().route.fullPath.replace(/#.*$/, "")) : undefined
  }
  return createComponent(FormStatusContext, {
    value: status,
    get children() {
      return createComponent(
        FormElement,
        merge(rest, {
          ref(node: HTMLFormElement) {
            element = node
            ;(rest.ref as ((node: HTMLFormElement) => void) | undefined)?.(node)
          },
          get method() {
            return typeof props.action === "function" ? "post" : "get"
          },
          get action() {
            return target()
          },
          get enctype() {
            return props.encType
          },
          "data-hamur-form": "",
          get "data-hamur-replace"() {
            return props.replace ? "" : undefined
          },
          get "data-hamur-reset"() {
            return props.reset ? "" : undefined
          },
          get "data-hamur-reload"() {
            return props.reloadDocument ? "" : undefined
          },
          get "data-hamur-refresh"() {
            return props.refresh === false ? "false" : undefined
          },
          get "data-hamur-restore"() {
            return props.restore === false ? "false" : undefined
          },
          get "data-hamur-scroll"() {
            return formAttributes(props)["data-hamur-scroll"]
          },
          get "data-hamur-keepfocus"() {
            return formAttributes(props)["data-hamur-keepfocus"]
          },
          get "data-hamur-view-transition"() {
            return formAttributes(props)["data-hamur-view-transition"]
          },
          get children() {
            return props.children
          },
        }),
      )
    },
  })
}
