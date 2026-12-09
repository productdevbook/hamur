/**
 * A part that takes its host element out of the document (Field.Error) leaves a comment at its
 * place. Programmatic renderers (tests, and later portals) use it to position siblings.
 */
export const hostAnchors = new WeakMap<Element, Node>()
