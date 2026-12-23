import type { Accessor } from "solid-js"
import { Errored, Loading, createComponent, createUniqueId, untrack, useContext } from "solid-js"
import type { JSX } from "@solidjs/web"
import { isServer } from "@solidjs/web"
import type { ErrorBoundaryFallbackProps } from "hamur/adapter"
import { clientFallback, clientFallbackIds } from "hamur/adapter"
import { AppContext as AppStateContext } from "../contexts.ts"
import { originalOf } from "../errors.ts"

export interface ClientFallbackProps {
  fallback?: JSX.Element
  keepFallback?: boolean
  onSsrError?: (error: unknown) => unknown
  children?: JSX.Element
}

/** A throw in `children` during SSR renders `fallback` in the HTML; the browser renders `children` again from scratch. */
export function ClientFallback(props: ClientFallbackProps): JSX.Element {
  const id = createUniqueId()
  const app = isServer ? useContext(AppStateContext)?.().app : undefined
  const rendered = !isServer && clientFallbackIds.delete(id)
  let retried = false
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>, reset: () => void) => {
      if (app) clientFallback(app, id, originalOf(untrack(error)), props.onSsrError)
      else if (rendered && !retried) {
        retried = true
        queueMicrotask(reset)
      }
      return props.fallback ?? null
    },
    get children() {
      return rendered && props.keepFallback
        ? createComponent(Loading, {
            get fallback() {
              return props.fallback
            },
            get children() {
              return props.children
            },
          })
        : props.children
    },
  })
}

export function ErrorBoundary(props: {
  fallback: (props: ErrorBoundaryFallbackProps) => JSX.Element
  children?: JSX.Element
}): JSX.Element {
  return createComponent(Errored, {
    fallback: (error: Accessor<unknown>, reset: () => void) =>
      props.fallback({
        get error() {
          return error()
        },
        reset,
      }),
    get children() {
      return props.children
    },
  })
}
