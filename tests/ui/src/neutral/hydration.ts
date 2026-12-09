const HYDRATION_KEYS = new Set(['data-hk', '_hk'])

/**
 * An element's attribute names without the hydration keys a server renderer adds (Solid's `_hk`)
 * and a web part's option attributes (`present`), which are the app's input, not what it rendered.
 */
export function renderedAttributeNames(element: Element): string[] {
  const options = (element.constructor as { observedAttributes?: string[] }).observedAttributes
  return element
    .getAttributeNames()
    .filter((name) => !HYDRATION_KEYS.has(name) && !options?.includes(name))
}
