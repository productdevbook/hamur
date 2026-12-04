import { holds, textOf, valueOfControl } from "./form-values.ts"

const NOT_RESTORED = new Set(["password", "file", "hidden", "submit", "button", "reset", "image"])

interface Control {
  tagName: string
  name?: string
  type?: string
  value?: string
  defaultValue?: string
  checked?: boolean
  defaultChecked?: boolean
  options?: ArrayLike<{ value: string; selected: boolean; defaultSelected: boolean }>
  multiple?: boolean
  focus?: () => void
  getAttribute?: (name: string) => string | null
}

interface FormLike {
  querySelectorAll?: (selector: string) => ArrayLike<Control>
  querySelector?: (selector: string) => Control | null
}

/**
 * After a failure with `values`, puts them into the controls of the submitted form that are empty (`defaultValue`,
 * `defaultChecked`, `defaultSelected`), as the server does for a post without JavaScript.
 */
export function restoreLiveForm(form: FormLike, values: unknown): void {
  if (typeof values !== "object" || values === null) return
  for (const control of Array.from(form.querySelectorAll?.("input[name], textarea[name], select[name]") ?? [])) {
    const name = control.name
    if (!name) continue
    const current = valueOfControl(values, name)
    if (current === undefined) continue
    const tag = control.tagName.toLowerCase()
    if (tag === "select") {
      const options = Array.from(control.options ?? [])
      if (options.some((option) => option.selected)) continue
      let taken = false
      for (const option of options) {
        if (taken && !control.multiple) break
        if (holds(current, option.value)) {
          option.defaultSelected = true
          taken = true
        }
      }
    } else if (tag === "textarea") {
      const shown = textOf(Array.isArray(current) ? undefined : current)
      if (control.value === "" && shown !== undefined) control.defaultValue = shown
    } else {
      const type = (control.type ?? "text").toLowerCase()
      if (NOT_RESTORED.has(type)) continue
      if (type === "checkbox" || type === "radio") {
        const matches =
          type === "checkbox" && current === true && control.getAttribute?.("value") == null
            ? true
            : holds(current, control.value ?? "on")
        if (matches && !control.checked) control.defaultChecked = true
      } else {
        const shown = textOf(Array.isArray(current) ? undefined : current)
        if (control.value === "" && shown !== undefined) control.defaultValue = shown
      }
    }
  }
}

/** The first element with `aria-invalid="true"` in the form, else in the document. */
export function focusFirstInvalid(form: FormLike, document: FormLike | undefined): boolean {
  const invalid = form.querySelector?.('[aria-invalid="true"]') ?? document?.querySelector?.('[aria-invalid="true"]')
  invalid?.focus?.()
  return invalid != null
}

interface FocusEvents {
  addEventListener(type: "focusin", listener: () => void, capture?: boolean): void
  removeEventListener(type: "focusin", listener: () => void, capture?: boolean): void
}

/** Whether focus moved to another element since `watchFocus`; `stop()` ends the listening. */
export interface FocusWatch {
  moved(): boolean
  stop(): void
}

/** Starts listening for a `focusin` anywhere in the form's document: whoever moved focus after a submit did it, so nothing is focused for them later. */
export function watchFocus(form: { ownerDocument?: FocusEvents | null }): FocusWatch {
  const document = form.ownerDocument ?? undefined
  let moved = false
  const listener = () => void (moved = true)
  document?.addEventListener("focusin", listener, true)
  return { moved: () => moved, stop: () => document?.removeEventListener("focusin", listener, true) }
}

/**
 * For a `Form action={fn}` whose post came to a failure with issues: the library shows the result after the call
 * settled, so the first invalid field of this form (never one elsewhere) gets the focus once the form changes, or after
 * `wait` ms when it does not (the result is on screen already, or the same). Nothing is focused when focus moved since the
 * submit (`watch`), and the first focus ends it.
 */
export function focusInvalidWhenShown(
  form: FormLike & { ownerDocument?: FocusEvents | null },
  watch: FocusWatch,
  wait = 250,
): void {
  const Observer = (globalThis as { MutationObserver?: typeof MutationObserver }).MutationObserver
  const timers: Array<ReturnType<typeof setTimeout>> = []
  let observer: MutationObserver | undefined
  let done = false
  const finish = () => {
    done = true
    observer?.disconnect()
    for (const timer of timers) clearTimeout(timer)
    watch.stop()
  }
  const focusNow = () => {
    if (done) return
    if (!watch.moved()) focusFirstInvalid(form, undefined)
    finish()
  }
  if (watch.moved()) return finish()
  timers.push(setTimeout(focusNow, wait))
  if (!Observer) return
  observer = new Observer(() => {
    observer?.disconnect()
    timers.push(setTimeout(focusNow, 0))
  })
  observer.observe(form as unknown as Node, { subtree: true, childList: true, attributes: true })
}
