import { act, fireEvent } from '@mui/internal-test-utils'

/**
 * Types `keys` into the focused text field one key at a time inside one task: keydown, the
 * character inserted at the caret, `input`, keyup. Nothing renders between the keys, as when keys
 * arrive faster than a framework's render (user-event yields a microtask between keys, which
 * flushes a framework that renders in a microtask). Works on an `input` and a `textarea`.
 */
export async function typeInOneTask(keys: string) {
  await act(async () => {
    for (const key of keys) {
      const target = document.activeElement as HTMLInputElement | HTMLTextAreaElement
      const init = { key, bubbles: true, cancelable: true }
      if (target.dispatchEvent(new KeyboardEvent('keydown', init))) {
        const start = target.selectionStart ?? target.value.length
        const end = target.selectionEnd ?? target.value.length
        const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), 'value')!.set!
        setter.call(target, target.value.slice(0, start) + key + target.value.slice(end))
        target.setSelectionRange(start + 1, start + 1)
        target.dispatchEvent(
          new InputEvent('input', { bubbles: true, data: key, inputType: 'insertText' }),
        )
      }
      target.dispatchEvent(new KeyboardEvent('keyup', init))
    }
  })
}

/** A `paste` of `value` as `text/plain` that the browser would insert when it is not prevented. */
export async function pasteInto(target: HTMLElement, value: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: {
      getData: (type: string) => (type === 'text/plain' ? value : ''),
      types: ['text/plain'],
    },
  })
  return fireEvent(target, event)
}
