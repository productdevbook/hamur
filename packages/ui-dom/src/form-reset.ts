import { isElement } from '@floating-ui/utils/dom'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from './popups/timeout'

/** The forms whose controls a Save Bar resets: a custom element does not reset itself there. */
export const heldForms = new WeakMap<object, number>()

const pendingByControl = new WeakMap<object, () => void>()

/** The browser calls a form-associated custom element only after accepting the reset. */
export function flushFormReset(control: object) {
  const commit = pendingByControl.get(control)
  if (!commit) return false
  commit()
  return true
}

/**
 * An ancestor can still cancel a reset after the form's listeners run. Wait for the browser's
 * formResetCallback when available, or check defaultPrevented in the next task.
 */
export class FormReset {
  private form: HTMLFormElement | null = null
  private control: object | null = null
  private ownerRoot: Node | null = null
  private readonly timeouts = new Set<Timeout>()

  constructor(private readonly onReset: (event: Event) => void) {}

  /** Whether a reset happened that an ancestor could still have canceled. */
  get waiting() {
    return this.timeouts.size > 0
  }

  /** Watches the form that owns `input`; `null` lets go. */
  sync(input: { readonly form: HTMLFormElement | null } | null | undefined) {
    this.watch(input?.form ?? null, input)
  }

  /** Watches `form`; another form, or `null`, drops the reset that waits. */
  watch(form: HTMLFormElement | null, control?: object | null) {
    if (this.control && (control !== this.control || form !== this.form)) {
      pendingByControl.delete(this.control)
    }
    const root =
      isElement(control) && 'form' in control && control.hasAttribute('form')
        ? control.getRootNode()
        : null
    if (root !== this.ownerRoot) {
      this.ownerRoot?.removeEventListener('reset', this.refreshOwner, true)
      this.ownerRoot = root
      root?.addEventListener('reset', this.refreshOwner, true)
    }
    this.control = form || root ? (control ?? null) : null
    if (form === this.form) return
    for (const timeout of this.timeouts) timeout.clear()
    this.timeouts.clear()
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = form
    form?.addEventListener('reset', this.handleReset)
  }

  dispose() {
    this.watch(null)
  }

  // A named form can be replaced without rendering its controls.
  private refreshOwner = () => {
    const input = this.control as HTMLInputElement
    if (input.form !== this.form) this.sync(input)
  }

  private handleReset = (event: Event) => {
    if (getTarget(event) !== this.form) {
      return
    }
    // A later cancelled reset must not replace an earlier accepted one.
    const timeout = new Timeout()
    this.timeouts.add(timeout)
    const control = this.control
    const commit = () => {
      if (control && pendingByControl.get(control) === commit) {
        pendingByControl.delete(control)
      }
      timeout.clear()
      this.timeouts.delete(timeout)
      if (!event.defaultPrevented) {
        this.onReset(event)
      }
    }
    if (control) pendingByControl.set(control, commit)
    timeout.start(0, commit)
  }
}
