import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { focusable, getTabbableNearElement, tabbable } from './popups/tabbable'

/**
 * Open UI `itemcontrols`, shared by Grid List (an item is a row) and Data Table (an item is a
 * cell): the Tab entry that lands on the widget's tab stop, the Tab and Shift+Tab walk through an
 * item's controls and out of the widget, the control lookup and the press-inside-a-control guard.
 */

/** An element between a press target and the item that owns the press. */
const CONTROL_SELECTOR =
  'a[href],area[href],button,input,select,textarea,label,summary,iframe,object,embed,' +
  '[tabindex],[contenteditable]:not([contenteditable="false"]),audio[controls],video[controls]'

/**
 * Lands a Tab or Shift+Tab that enters the widget from outside on its tab stop. `getEntryTarget`
 * says where focus arriving on `target` goes instead, or `null` to leave it where it landed.
 */
export class TabEntry {
  private root: HTMLElement | null = null
  private doc: Document | null = null
  private entry: { backward: boolean } | null = null
  /** The element a Tab entry was moved away from: its own `focusin` is not a real focus. */
  private redirectedFrom: EventTarget | null = null

  constructor(
    private readonly getEntryTarget: (target: Element, backward: boolean) => HTMLElement | null,
  ) {}

  /** Adds the capture listeners on the root's owner document; `null` removes them. */
  setRoot(element: HTMLElement | null) {
    if (this.doc) {
      this.doc.removeEventListener('keydown', this.handleKeyDown, true)
      this.doc.removeEventListener('keyup', this.handleKeyUp, true)
      this.doc.removeEventListener('focusin', this.handleFocusIn, true)
    }
    this.root = element
    this.doc = element ? ownerDocument(element) : null
    if (this.doc) {
      this.doc.addEventListener('keydown', this.handleKeyDown, true)
      this.doc.addEventListener('keyup', this.handleKeyUp, true)
      this.doc.addEventListener('focusin', this.handleFocusIn, true)
    }
  }

  /** Whether a `focusin` on `target` is the one a Tab entry redirected; it is consumed. */
  isRedirected(target: EventTarget | null) {
    if (target && target === this.redirectedFrom) {
      this.redirectedFrom = null
      return true
    }
    return false
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab' || !this.root || !this.doc) {
      return
    }
    this.entry = contains(this.root, activeElement(this.doc)) ? null : { backward: event.shiftKey }
  }

  private handleKeyUp = (event: KeyboardEvent) => {
    if (event.key === 'Tab') {
      this.entry = null
    }
  }

  private handleFocusIn = (event: FocusEvent) => {
    const entry = this.entry
    this.entry = null
    const root = this.root
    const target = getTarget(event) as Element | null
    if (!entry || !root || !target || !contains(root, target)) {
      return
    }
    const next = this.getEntryTarget(target, entry.backward)
    if (!next || next === target) {
      return
    }
    this.redirectedFrom = target
    next.focus()
  }
}

/** The controls of an item: the tabbable elements of `container`, minus those `exclude` says. */
export function getItemControls(
  container: Element,
  exclude: (element: HTMLElement) => boolean,
): HTMLElement[] {
  return (tabbable(container) as HTMLElement[]).filter(
    (element) => element !== container && !exclude(element),
  )
}

/**
 * Where Tab or Shift+Tab goes from `target` inside an item: the next or previous control, the
 * item, or out of the widget (`out`). `disabled` items send every Tab out.
 */
export function getItemTabTarget(options: {
  item: HTMLElement
  controls: readonly HTMLElement[]
  target: Element
  backward: boolean
  disabled: boolean
}): HTMLElement | 'out' {
  const { item, controls, target, backward } = options
  if (options.disabled) {
    return 'out'
  }
  if (target === item) {
    return !backward && controls.length > 0 ? controls[0] : 'out'
  }
  const index = controls.findIndex((control) => contains(control, target))
  if (backward) {
    return index > 0 ? controls[index - 1] : item
  }
  return index !== -1 && index + 1 < controls.length ? controls[index + 1] : 'out'
}

/** Handles Tab or Shift+Tab inside an item: moves focus and prevents the default when it acts. */
export function handleItemTab(
  event: { shiftKey: boolean; preventDefault(): void },
  options: {
    root: HTMLElement
    item: HTMLElement
    controls: readonly HTMLElement[]
    target: Element
    disabled: boolean
  },
) {
  const backward = event.shiftKey
  const next = getItemTabTarget({ ...options, backward })
  const element = next === 'out' ? getTabbableOutside(options.root, backward ? -1 : 1) : next
  if (element) {
    event.preventDefault()
    element.focus()
  }
}

/**
 * The first tabbable element after (`1`) or before (`-1`) the widget's subtree. The widget element
 * takes no focus, so the search starts from its last or first focusable element.
 */
export function getTabbableOutside(root: HTMLElement, direction: 1 | -1): HTMLElement | null {
  const inside = focusable(root)
  const reference = direction === 1 ? inside[inside.length - 1] : inside[0]
  if (!reference) {
    return null
  }
  const next = getTabbableNearElement(reference, direction, root)
  return next && !contains(root, next) ? (next as HTMLElement) : null
}

/** Whether a press target is inside a control (a focusable element or a label) of `item`. */
export function isInsideControl(target: Element, item: Element) {
  for (let node: Element | null = target; node && node !== item; node = node.parentElement) {
    if (node.matches(CONTROL_SELECTOR)) {
      return true
    }
  }
  return false
}
