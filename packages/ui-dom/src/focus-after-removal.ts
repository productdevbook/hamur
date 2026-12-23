import { isFocusable } from './popups/tabbable'
import { focusWithTabIndex, getFirstControl, isFocused } from './temporary-focus'

export interface FocusAfterRemovalOptions {
  /** The elements of the entries that are left, in order. */
  entries: readonly (HTMLElement | null | undefined)[]
  /** The index the removed entry had. */
  index: number
  /** The control that adds an entry. */
  add?: HTMLElement | null | undefined
  /** Takes the focus last, through a `tabindex` of its own while it has it. */
  container: HTMLElement | null | undefined
  /** Controls that never take the focus, such as the one that removes: a second press must not remove again. */
  skip?: ((element: Element) => boolean) | undefined
}

/**
 * Moves focus after an entry was removed: to the first control of the next entry, else of the
 * previous one, else to `add`, else to `container`. Returns the element that has focus.
 */
export function focusAfterRemoval(options: FocusAfterRemovalOptions): HTMLElement | null {
  const { entries, index, add, container, skip } = options
  for (const entry of [...entries.slice(index), ...entries.slice(0, index).reverse()]) {
    const control = getFirstControl(entry, skip)
    control?.focus()
    if (control && isFocused(control)) return control
  }
  if (add && isFocusable(add)) {
    add.focus()
    if (isFocused(add)) return add
  }
  return container && focusWithTabIndex(container) ? container : null
}
