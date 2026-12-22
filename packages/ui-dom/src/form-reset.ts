import { getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from './popups/timeout'

/**
 * Calls `onReset` one task after the `reset` of a form, unless a listener cancelled it: an
 * ancestor's `preventDefault()` runs after the form's own listeners.
 */
export class FormReset {
  private form: HTMLFormElement | null = null
  private readonly pending = new Set<Timeout>()

  constructor(private readonly onReset: (event: Event) => void) {}

  /** Watches the form that owns `input`; `null` lets go. */
  sync(input: { readonly form: HTMLFormElement | null } | null | undefined) {
    this.watch(input?.form ?? null)
  }

  /** Watches `form`; another form, or `null`, drops the reset that waits. */
  watch(form: HTMLFormElement | null) {
    if (form === this.form) {
      return
    }
    for (const timeout of this.pending) timeout.clear()
    this.pending.clear()
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = form
    form?.addEventListener('reset', this.handleReset)
  }

  dispose() {
    this.watch(null)
  }

  private handleReset = (event: Event) => {
    if (getTarget(event) !== this.form) {
      return
    }
    // A later cancelled reset must not replace an earlier accepted one.
    const timeout = new Timeout()
    this.pending.add(timeout)
    timeout.start(0, () => {
      this.pending.delete(timeout)
      if (!event.defaultPrevented) {
        this.onReset(event)
      }
    })
  }
}
