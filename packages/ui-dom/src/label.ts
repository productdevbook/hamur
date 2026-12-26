import { isHTMLElement } from '@floating-ui/utils/dom'
import { closest, getTarget } from '@hamur/ui-utils/shadowDom'

export function focusElementWithVisible(element: HTMLElement) {
  element.focus({ focusVisible: true } as FocusOptions)
}

/** Finds an element by id from a label, walking out through shadow roots. */
export function getControlById(label: Element, id: string) {
  let root = label.getRootNode() as Document | ShadowRoot
  while ('host' in root) {
    const element = root.getElementById(id)
    if (element) {
      return element
    }
    root = root.host.getRootNode() as Document | ShadowRoot
  }
  return label.ownerDocument.getElementById(id)
}

/**
 * Click and mousedown behavior of a label: no text selection on double click, and for non-native
 * labels focusing the control the label points at.
 */
export function handleLabelInteraction(
  event: MouseEvent,
  options: { nativeLabel: boolean; controlId: string | null | undefined },
) {
  interactWithLabel(event, event.currentTarget as Element, options.nativeLabel, options.controlId)
}

export function interactWithLabel(
  event: MouseEvent,
  label: Element,
  native: boolean,
  id?: string | null,
  fallback?: () => Element | null | undefined,
  focus?: () => void,
) {
  if (closest(getTarget(event) as Node | null, 'button,input,select,textarea')) return
  if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
  if (native) return
  if (focus) return focus()
  const control = id ? getControlById(label, id) : null
  const target = isHTMLElement(control) ? control : fallback?.()
  if (isHTMLElement(target)) focusElementWithVisible(target)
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
