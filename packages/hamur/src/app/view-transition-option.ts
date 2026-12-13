import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3043 } from "../shared/diagnostics/client/HAMUR_E3043.ts"
/** `app.viewTransition` and `meta.viewTransition`; `{ enabled }` unset means on. */
export type ViewTransitionOption = boolean | "always" | { enabled?: boolean | "always"; types?: readonly string[] }

/** `navigate(to, { viewTransition })` and `Link viewTransition`. */
export type ViewTransitionCall = boolean | { types: readonly string[] }

/** What the navigator needs of a `ViewTransition` (the DOM type is not in every `lib`). */
export interface ViewTransitionHandle {
  readonly ready: Promise<void>
  readonly finished: Promise<void>
  readonly updateCallbackDone: Promise<void>
  skipTransition(): void
}

export const VIEW_TRANSITION_ATTRIBUTE = "data-hamur-view-transition"

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
/** A type is a non-empty string without whitespace that is not `"false"`, so it survives `data-hamur-view-transition`. */
export const isViewTransitionType = (value: unknown): value is string =>
  typeof value === "string" && value !== "" && value !== "false" && !/\s/.test(value)
export const isTypes = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every(isViewTransitionType)
export const isEnabled = (value: unknown): value is boolean | "always" =>
  typeof value === "boolean" || value === "always"

/** Whether `value` is a valid `app.viewTransition` or `meta.viewTransition`. */
export function isViewTransitionOption(value: unknown): boolean {
  if (value === undefined || isEnabled(value)) return true
  return (
    isObject(value) &&
    (value.enabled === undefined || isEnabled(value.enabled)) &&
    (value.types === undefined || isTypes(value.types))
  )
}

/** Whether `value` is a valid `navigate` option or `Link` prop. */
export const isViewTransitionCall = (value: unknown): boolean =>
  value === undefined || typeof value === "boolean" || (isObject(value) && isTypes(value.types))

/** The value of `data-hamur-view-transition`: `""` is true, `"false"` is false, anything else is the space-separated types. */
export function viewTransitionFromAttribute(value: string | null): ViewTransitionCall | undefined {
  if (value === null) return undefined
  const text = value.trim()
  if (text === "") return true
  if (text === "false") return false
  return { types: text.split(/\s+/) }
}

/** The inverse of `viewTransitionFromAttribute`: what a `Link viewTransition` prop writes, `undefined` for no attribute. */
export function viewTransitionAttribute(value: ViewTransitionCall | undefined): string | undefined {
  if (value === undefined) return undefined
  if (typeof value === "boolean") return value ? "" : "false"
  if (!isTypes(value.types))
    throw new DiagnosticError(HAMUR_E3043, {
      name: "viewTransition types",
      forms: "non-empty strings without whitespace",
      value: JSON.stringify(value.types),
    })
  return value.types.join(" ")
}

export interface ViewTransitionPlan {
  types: string[]
  always: boolean
}

function layer(value: unknown): { enabled: boolean | "always" | undefined; types: readonly string[] } {
  if (isEnabled(value)) return { enabled: value, types: [] }
  if (isObject(value))
    return {
      enabled: (value.enabled as boolean | "always" | undefined) ?? true,
      types: (value.types as readonly string[] | undefined) ?? [],
    }
  return { enabled: undefined, types: [] }
}

/**
 * The navigation option, else `meta`, else `app` turns it on; the types are the app's, the page's and the call's.
 * A value of the wrong type, at any of the three, resolves to none.
 */
export function resolveViewTransition(app: unknown, meta: unknown, call: unknown): ViewTransitionPlan | undefined {
  if (!isViewTransitionOption(app) || !isViewTransitionOption(meta) || !isViewTransitionCall(call) || call === false)
    return undefined
  const base = layer(app)
  const own = layer(meta)
  const enabled = own.enabled ?? base.enabled
  if (call === undefined && !enabled) return undefined
  const callTypes = isObject(call) ? (call.types as readonly string[]) : []
  return {
    types: [...new Set([...base.types, ...(own.enabled === false ? [] : own.types), ...callTypes])],
    always: enabled === "always",
  }
}
