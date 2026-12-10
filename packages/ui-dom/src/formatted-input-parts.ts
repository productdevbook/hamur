import { Timeout } from './popups/timeout'

/** `next`, or `last` when every field is equal: a controller caches its model by params identity. */
export function sameParams<T extends object>(last: T | undefined, next: T): T {
  if (!last) return next
  for (const key in next) if (!Object.is(last[key], next[key])) return next
  return last
}

interface EnterField {
  setTouched(touched: boolean): void
  readonly validation: { commit(value: unknown): unknown }
}

interface EnterForm {
  readonly elementRef?: { readonly current: unknown } | undefined
  readonly submitCountRef?: { readonly current: number } | undefined
}

/**
 * Enter in a formatted input touches the field and commits `value()`, after the Form's implicit
 * submission when the input submits the Form (which validates it itself).
 */
export function commitOnEnter(
  timeout: Timeout,
  event: KeyboardEvent,
  scope: { field: EnterField; form: EnterForm } | undefined,
  value: () => unknown,
) {
  if (event.key !== 'Enter' || !scope) return
  const { field, form } = scope
  field.setTouched(true)
  const owner = (event.currentTarget as HTMLInputElement | null)?.form
  const counter = form.submitCountRef
  if (owner && owner === form.elementRef?.current && !event.defaultPrevented && counter) {
    const count = counter.current
    timeout.start(0, () => {
      if (counter.current === count) field.validation.commit(value())
    })
    return
  }
  field.validation.commit(value())
}

/**
 * The hidden input's handlers: its `invalid` gives a pinned input a size, so Chrome shows the
 * validation message, and its focus moves to the control.
 */
export const hiddenInputHandlers = {
  invalid(_: Event, { el }: { el: Element }) {
    ;(el as HTMLElement).style.width = '1px'
    ;(el as HTMLElement).style.height = '1px'
  },
  focus(_: Event, { state }: { state: { controlElement?: HTMLElement | undefined } }) {
    state.controlElement?.focus()
  },
}

export { Timeout }
