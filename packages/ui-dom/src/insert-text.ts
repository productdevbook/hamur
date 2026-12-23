import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import type { TextControlElement } from './popups/textControlAnchor'

// The caller keeps to `maxlength`, which not every browser applies here.
export function insertText(
  element: TextControlElement,
  text: string,
  start: number,
  end: number,
  inputType: 'insertText' | 'insertReplacementText' = 'insertText',
) {
  const doc = ownerDocument(element) as Document & { execCommand?: Document['execCommand'] }
  if (activeElement(doc) !== element) element.focus()
  element.setSelectionRange(start, end)
  // `delete` with nothing selected is a Backspace.
  if (text === '' && start === end) return
  let inserted = false
  if (typeof doc.execCommand === 'function') {
    try {
      inserted =
        text === '' ? doc.execCommand('delete', false) : doc.execCommand('insertText', false, text)
    } catch {
      inserted = false
    }
  }
  if (inserted) return
  element.setRangeText(text, start, end, 'end')
  const EventConstructor = ownerWindow(element).InputEvent ?? InputEvent
  element.dispatchEvent(new EventConstructor('input', { bubbles: true, inputType, data: text }))
}
