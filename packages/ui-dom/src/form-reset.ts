import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { closest, getTarget } from '@hamur/ui-utils/shadowDom'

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
class ResetBinding {
  private target: Node | null = null
  private control: object | null = null
  private stop: (() => void) | null = null
  private owner: (() => HTMLFormElement | null) | undefined
  private readonly timeouts = new Set<ReturnType<typeof setTimeout>>()

  constructor(private readonly onReset: (event: Event) => void) {}

  /** Whether a reset happened that an ancestor could still have canceled. */
  get waiting() {
    return this.timeouts.size > 0
  }

  protected listen(
    target: Node | null,
    control: object | null = null,
    owner?: () => HTMLFormElement | null,
  ) {
    this.owner = owner
    if (this.target === target && this.control === control) return
    if (this.control) pendingByControl.delete(this.control)
    this.timeouts.forEach(clearTimeout)
    this.timeouts.clear()
    this.stop?.()
    this.control = control
    this.target = target
    this.stop = target && addEventListener(target, 'reset', this.handleReset, true)
  }

  dispose() {
    this.listen(null)
  }

  private handleReset = (event: Event) => {
    const form = getTarget(event)
    if (form !== (this.owner ? this.owner() : this.target)) return
    // A later cancelled reset must not replace an earlier accepted one.
    const control = this.control
    const commit = () => {
      if (control && pendingByControl.get(control) === commit) {
        pendingByControl.delete(control)
      }
      clearTimeout(timeout)
      this.timeouts.delete(timeout)
      if (!event.defaultPrevented && (!this.owner || this.owner() === form)) {
        this.onReset(event)
      }
    }
    if (control) pendingByControl.set(control, commit)
    const timeout = setTimeout(commit, 0)
    this.timeouts.add(timeout)
  }
}

export class FormReset extends ResetBinding {
  /** Watches the form that owns `input`; `null` lets go. */
  sync(input: { readonly form: HTMLFormElement | null } | null | undefined) {
    this.watch(input?.form ?? null, input, input as HTMLInputElement | null | undefined)
  }

  /** Watches `form`; another form, or `null`, drops the reset that waits. */
  watch(form: HTMLFormElement | null, control?: object | null, owned?: HTMLInputElement | null) {
    if (owned?.hasAttribute?.('form')) {
      this.listen(owned.getRootNode(), control, () => owned.form)
    } else {
      this.listen(form, control)
    }
  }
}

export function formOwner(root: Element, id?: string) {
  const native = (root as HTMLInputElement).form
  if (!id) return native?.tagName === 'FORM' ? native : closest(root, 'form')
  const scope = root.getRootNode() as Document | ShadowRoot
  const form =
    native?.tagName === 'FORM' && native.getRootNode() === scope
      ? native
      : scope.getElementById?.(id)
  return form?.tagName === 'FORM' ? (form as HTMLFormElement) : null
}

export class RootFormReset extends ResetBinding {
  bind(root: Element | null, id?: string) {
    if (root && id) this.listen(root.getRootNode(), root, () => formOwner(root, id))
    else this.listen(root && formOwner(root), root)
  }
}

export function onFormSubmit(
  control: Element,
  owner: () => HTMLFormElement | null,
  submit: (event: Event) => void,
) {
  return addEventListener(
    control.getRootNode() as Document | ShadowRoot,
    'submit',
    (event: Event) => {
      if (getTarget(event) === owner()) submit(event)
    },
    true,
  )
}
