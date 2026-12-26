export function composingKey(target: Element, key: string) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key })
  Object.defineProperty(event, 'which', { value: 229 })
  return target.dispatchEvent(event)
}
