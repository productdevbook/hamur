/**
 * An element's classes, sorted. Angular's `[class]` binding writes classes one by one, so the
 * attribute's order is not `cn`'s; the set is what a test compares.
 */
export function classes(element: Element) {
  return [...element.classList].toSorted()
}

/**
 * The classes of a class string, sorted and each once (`classList` is a set; `cn` keeps a class
 * two merged strings both have), to compare with `classes`.
 */
export function classesOf(value: string) {
  return [...new Set(value.split(/\s+/).filter(Boolean))].toSorted()
}
