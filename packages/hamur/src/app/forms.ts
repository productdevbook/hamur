import { logClient } from "./client-log.ts"
import { navigationOptions, submitFlag, submitOption } from "./anchor.ts"
import type { NavigateOptions } from "./navigator/index.ts"
import { trustedAttribute } from "./trusted.ts"
import { formToObject } from "./form.ts"
import type { FormOutcome } from "./action-runner.ts"
import { focusInvalidWhenShown, watchFocus } from "./form-restore.ts"

export interface FormSubmitArgs {
  formData: FormData
  submitter: HTMLElement | null
  cancel(): void
}

export interface EnhanceOptions {
  replace?: boolean
  reset?: boolean
  refresh?: boolean
  restore?: boolean
  onSubmit?(args: FormSubmitArgs): void
  /**
   * `Form action={fn}`: the form does not post a document or go through the navigator; its fields,
   * `formToObject(new FormData(form, submitter))`, and the `FormData` itself, are handed to `call` after `onSubmit`. A
   * submitter with `formaction` or `formmethod` goes its own way, to the navigator or the browser, as for any form.
   * `call` resolves `true` after a success, which resets a `data-hamur-reset` form, and `"invalid"` after a failure with
   * issues, which focuses the form's first invalid field.
   */
  call?(input: Record<string, unknown>, formData: FormData): Promise<FormOutcome>
}

const holding = new WeakMap<HTMLFormElement, number>()

/** `data-pending` on a `data-hamur-form` form while any submission of it runs; the returned function ends that submission's hold. */
export function holdPending(form: HTMLFormElement | undefined): () => void {
  if (!form?.hasAttribute("data-hamur-form")) return () => {}
  holding.set(form, (holding.get(form) ?? 0) + 1)
  form.setAttribute("data-pending", "")
  let released = false
  return () => {
    if (released) return
    released = true
    const left = (holding.get(form) ?? 1) - 1
    if (left > 0) return void holding.set(form, left)
    holding.delete(form)
    form.removeAttribute("data-pending")
  }
}

/** How the redirect of a form's post navigates. */
export type FormNavigation = Pick<NavigateOptions, "replace" | "scroll" | "keepFocus" | "viewTransition">

const navigations = new WeakMap<FormData, FormNavigation>()

/** The navigation options the form that sent `formData` through `EnhanceOptions.call` carried; `undefined` for none. */
export function formNavigation(formData: FormData | undefined): FormNavigation | undefined {
  return formData && navigations.get(formData)
}

const registered = new WeakMap<HTMLFormElement, EnhanceOptions>()

function attributesOf(options: EnhanceOptions): Array<[string, string | null]> {
  const flag = (value: boolean | undefined) => (value === undefined ? undefined : value ? "" : null)
  const refresh = options.refresh === undefined ? undefined : options.refresh ? null : "false"
  const restore = options.restore === undefined ? undefined : options.restore ? null : "false"
  const entries: Array<[string, string | null | undefined]> = [
    ["data-hamur-form", ""],
    ["data-hamur-replace", flag(options.replace)],
    ["data-hamur-reset", flag(options.reset)],
    ["data-hamur-refresh", refresh],
    ["data-hamur-restore", restore],
  ]
  return entries.filter((entry): entry is [string, string | null] => entry[1] !== undefined)
}

export function enhance(form: HTMLFormElement, options: EnhanceOptions = {}): () => void {
  const previous = new Map<string, string | null>()
  for (const [name, value] of attributesOf(options)) {
    previous.set(name, form.getAttribute(name))
    if (value === null) form.removeAttribute(name)
    else form.setAttribute(name, trustedAttribute("form", name, value) as string)
  }
  registered.set(form, options)
  const submit = (event: SubmitEvent) => {
    if (event.defaultPrevented || !options.call) return
    const submitter = (event.submitter as HTMLElement | null) ?? null
    if (submitter?.hasAttribute("formaction") || submitter?.hasAttribute("formmethod")) return
    if (submitFlag(form, submitter, "data-hamur-reload")) return
    event.preventDefault()
    const formData = new FormData(form, submitter)
    const navigation: FormNavigation = {
      ...(submitFlag(form, submitter, "data-hamur-replace") ? { replace: true } : {}),
      ...navigationOptions((name) => submitOption(form, submitter, name)),
    }
    if (Object.keys(navigation).length) navigations.set(formData, navigation)
    let cancelled = false
    try {
      options.onSubmit?.({ formData, submitter, cancel: () => void (cancelled = true) })
    } catch (error) {
      logClient("error", error)
    }
    if (cancelled) return
    const release = holdPending(form)
    const watch = watchFocus(form as never)
    let running: Promise<FormOutcome>
    try {
      running = options.call(formToObject(formData), formData)
    } catch (error) {
      running = Promise.reject(error)
    }
    void running
      .then(
        (done) => {
          if (done === true && form.hasAttribute("data-hamur-reset")) form.reset()
          if (done === "invalid") focusInvalidWhenShown(form as never, watch)
          else watch.stop()
        },
        (error) => {
          watch.stop()
          logClient("error", error)
        },
      )
      .finally(release)
  }
  if (options.call) form.addEventListener("submit", submit)
  return () => {
    if (options.call) form.removeEventListener("submit", submit)
    if (registered.get(form) === options) registered.delete(form)
    for (const [name, value] of previous) {
      if (value === null) form.removeAttribute(name)
      else form.setAttribute(name, trustedAttribute("form", name, value) as string)
    }
  }
}

export function enhancedOptions(form: HTMLFormElement): EnhanceOptions | undefined {
  return registered.get(form)
}
