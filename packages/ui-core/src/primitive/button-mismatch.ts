const NATIVE_MESSAGE =
  'Base UI: A component that acts as a button expected a native <button> because the ' +
  '`nativeButton` prop is true. Rendering a non-<button> removes native button semantics, which ' +
  'can impact forms and accessibility. Use a real <button> in the `render` prop, or set ' +
  '`nativeButton` to `false`.'
const NON_NATIVE_MESSAGE =
  'Base UI: A component that acts as a button expected a non-<button> because the `nativeButton` ' +
  'prop is false. Rendering a <button> keeps native behavior while Base UI applies non-native ' +
  'attributes and handlers, which can add unintended extra attributes (such as `role` or ' +
  '`aria-disabled`). Use a non-<button> in the `render` prop, or set `nativeButton` to `true`.'

// StrictMode binds the same element twice: it is logged once.
const warned = new WeakSet<Element>()

/** Logs when the rendered element does not match the `nativeButton` prop. Call after mount. */
export function warnOnButtonMismatch(element: Element | null | undefined, native: boolean) {
  if (element && element.nodeType === 1 && (element.tagName === 'BUTTON') !== native) {
    if (warned.has(element)) return
    warned.add(element)
    console.error(native ? NATIVE_MESSAGE : NON_NATIVE_MESSAGE)
  }
}
