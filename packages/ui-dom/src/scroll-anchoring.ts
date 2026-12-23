/** Keep the browser from applying a second correction while the controller owns the scroll. */
export function suspendScrollAnchoring({ style }: HTMLElement) {
  const property = 'overflow-anchor'
  const value = style.getPropertyValue(property)
  const priority = style.getPropertyPriority(property)
  style.setProperty(property, 'none')
  return () => style.setProperty(property, value, priority)
}
