/** The elements that take arrow keys and text themselves. */
export const EDITABLE_SELECTOR =
  'input,textarea,select,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]'

export interface EditableTargetOptions {
  /** `input` types that are not editable here (a checkbox takes no arrow keys or text). */
  allowInputTypes?: readonly string[] | undefined
}

/**
 * Whether a key comes from an editable element inside `itemElement` (an app's rename input, a
 * text field in a row), so the widget leaves the key to it.
 */
export function isEditableTarget(
  target: EventTarget | null,
  itemElement: HTMLElement,
  options?: EditableTargetOptions,
) {
  const element = target as Element | null
  if (!element || element === itemElement || typeof element.closest !== 'function') {
    return false
  }
  if ((element as HTMLElement).isContentEditable === true) {
    return true
  }
  const editable = element.closest(EDITABLE_SELECTOR)
  if (!editable) {
    return false
  }
  const allowed = options?.allowInputTypes
  if (allowed && editable.tagName === 'INPUT') {
    return !allowed.includes((editable as HTMLInputElement).type)
  }
  return true
}
