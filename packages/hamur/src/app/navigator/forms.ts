import { logClient } from "../client-log.ts"
import { navigationOptions, submitFlag, submitOption } from "../anchor.ts"
import { enhancedOptions } from "../forms.ts"
import { decideSubmit, type InterceptContext } from "../intercept.ts"
import type { NavigationType } from "../navigation.ts"
import type { NavigateOptions } from "./index.ts"
import { nearestRoot } from "../../shared/app-id.ts"

/** What form submission reads of `createNavigator`'s closure. */
export interface FormsState {
  readonly root: Element
  readonly roots: WeakSet<object> | undefined
  readonly baseURL: string
  readonly paths: InterceptContext["paths"]
  readonly matchPage: InterceptContext["matchPage"]
  pageURL(): URL
  startNavigation(to: string, options: NavigateOptions, type: NavigationType): Promise<unknown>
}

function urlEncoded(formData: FormData): URLSearchParams {
  const params = new URLSearchParams()
  for (const [name, value] of formData) params.append(name, typeof value === "string" ? value : value.name)
  return params
}

export function createForms(state: FormsState) {
  const { root, roots, baseURL, paths, matchPage, pageURL, startNavigation } = state
  let submitting = 0
  let nativeSubmit: Event | undefined
  const submitted = <T>(run: Promise<T>): Promise<T> => {
    submitting++
    return run.finally(() => void submitting--)
  }

  /** Whether the unload that runs is a form submission's; read once per `beforeunload`. */
  function submitUnload(): boolean {
    const letGo = (nativeSubmit !== undefined && !nativeSubmit.defaultPrevented) || submitting > 0
    nativeSubmit = undefined
    return letGo
  }

  const onSubmit = (event: SubmitEvent) => {
    const form = event.target as HTMLFormElement | null
    if (typeof form?.getAttribute !== "function" || (roots && nearestRoot(event.composedPath(), roots) !== root)) return
    const submitter = event.submitter ?? null
    const decision = decideSubmit(
      event,
      {
        method: form.getAttribute("method"),
        action: form.getAttribute("action"),
        enctype: form.getAttribute("enctype"),
        target: form.getAttribute("target"),
        reload: submitFlag(form, submitter, "data-hamur-reload"),
        replace: submitFlag(form, submitter, "data-hamur-replace"),
      },
      submitter && {
        formMethod: submitter.getAttribute("formmethod"),
        formAction: submitter.getAttribute("formaction"),
        formEnctype: submitter.getAttribute("formenctype"),
        formTarget: submitter.getAttribute("formtarget"),
      },
      { current: pageURL().href, baseURL, paths, matchPage },
    )
    if (!decision.intercept) {
      const target = submitter?.getAttribute("formtarget") ?? form.getAttribute("target")
      if (!event.defaultPrevented && (!target || target === "_self")) nativeSubmit = event
      return
    }
    event.preventDefault()
    const formData = new FormData(form, submitter)
    const enhanced = enhancedOptions(form)
    if (enhanced?.onSubmit) {
      let cancelled = false
      try {
        enhanced.onSubmit({ formData, submitter, cancel: () => void (cancelled = true) })
      } catch (error) {
        logClient("error", error)
      }
      if (cancelled) return
    }
    const action = new URL(decision.action)
    action.search = urlEncoded(formData).toString()
    void submitted(
      startNavigation(
        action.href,
        { replace: decision.replace, ...navigationOptions((name) => submitOption(form, submitter, name)) },
        "form",
      ),
    ).catch((error) => logClient("error", error))
  }

  return { onSubmit, submitUnload }
}
