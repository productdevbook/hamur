/** Whether a component got content: Qwik hands an inline component `children` as `undefined`, `null` or an empty list when its JSX has none. */
export function hasChildren(children: unknown): boolean {
  if (children === undefined || children === null) return false
  return !(Array.isArray(children) && children.every((child) => !hasChildren(child)))
}
