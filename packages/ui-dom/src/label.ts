import { getTarget } from '@hamur/ui-utils/shadowDom'

export function focusElementWithVisible(element: HTMLElement) {
  element.focus({ focusVisible: true } as FocusOptions)
}

/** Finds an element by id from a label, walking out through shadow roots. */
export function getControlById(label: Element, id: string): HTMLElement | null {
  const root = label.getRootNode() as Document | ShadowRoot
  return root.getElementById?.(id) ?? ('host' in root ? getControlById(root.host, id) : null)
}

/**
 * Click and mousedown behavior of a label: no text selection on double click, and for non-native
 * labels focusing the control the label points at.
 */
export function handleLabelInteraction(
  event: MouseEvent,
  options: { nativeLabel: boolean; controlId: string | null | undefined },
) {
  if (options.nativeLabel) isLabelPress(event)
  else interactWithLabel(event, event.currentTarget as Element, options.controlId)
}

export function isLabelPress(event: MouseEvent) {
  const target = getTarget(event) as Element | null
  if (target?.closest?.('button,input,select,textarea,a[href]')) return false
  if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
  return true
}

export function interactWithLabel(
  event: MouseEvent,
  label: Element,
  id?: string | null,
  fallback?: () => Element | null | undefined,
) {
  if (!isLabelPress(event)) return
  const control = (id && getControlById(label, id)) || fallback?.()
  if (control && control instanceof (label.ownerDocument.defaultView ?? window).HTMLElement) {
    focusElementWithVisible(control)
  }
}

/**
 * Logs when the rendered element does not match the `nativeLabel` prop. Call after mount.
 * `forAttribute` is the name the adapter's users know the label association by (`htmlFor` in React and Svelte).
 */
export function warnOnLabelMismatch(
  element: Element | null | undefined,
  nativeLabel: boolean,
  forAttribute: string = 'for',
) {
  // `render` can produce a comment, which has no tag to check.
  if (!element || element.nodeType !== 1) {
    return
  }
  const isLabelTag = element.tagName === 'LABEL'
  if (nativeLabel && !isLabelTag) {
    console.error(
      'Base UI: <Field.Label> expected a <label> element because the `nativeLabel` prop is true. ' +
        'Rendering a non-<label> disables native label association, so `' +
        forAttribute +
        '` will not work. ' +
        'Use a real <label> in the `render` prop, or set `nativeLabel` to `false`.',
    )
  } else if (!nativeLabel && isLabelTag) {
    console.error(
      'Base UI: <Field.Label> expected a non-<label> element because the `nativeLabel` prop is false. ' +
        'Rendering a <label> assumes native label behavior while Base UI treats it as non-native, ' +
        'which can cause unexpected pointer behavior. Use a non-<label> in the `render` prop, or ' +
        'set `nativeLabel` to `true`.',
    )
  }
}
