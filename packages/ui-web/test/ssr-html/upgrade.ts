const height = (style: string) =>
  /^box-sizing:border-box;min-height:(\d+)px;?$/.exec(style.replaceAll(' ', ''))?.[1]

/** A removal or measurement with a known client-side cause. A repeated value never qualifies. */
function transition(element: Element, name: string, before: string, after: string | null) {
  if (name === 'style' && element.localName === 'hamur-emoji-picker-list') {
    const from = height(before)
    const to = height(after ?? '')
    if (from && to && Number(from) > Number(to)) return 'measured a shorter list'
  }
  if (after !== null) return
  const tag = element.localName
  if (name === 'hidden' && before === '') {
    if (tag.endsWith('-item-indicator') && element.hasAttribute('data-checked'))
      return 'showed the checked indicator'
    if (tag === 'hamur-editable-preview') return 'showed the preview'
    if (
      tag === 'hamur-tour-portal' ||
      (tag.startsWith('hamur-tour-') && element.hasAttribute('data-open'))
    )
      return 'showed the tour part'
    if (tag === 'hamur-overflow-list-item' && !element.hasAttribute('data-pinned'))
      return 'revealed an item for measurement'
  }
  if (
    name === 'data-popup-open' &&
    before === '' &&
    element.getAttribute('data-index') === '0' &&
    element.getAttribute('aria-expanded') === 'false'
  )
    return 'released the first trigger'
  if (name === 'data-overflow-list-item' && (before === '0' || before === '1'))
    return 'removed the item marker'
  if (name === 'data-overflow-list-indicator' && (before === '' || before === 'always'))
    return 'removed the indicator marker'
}

/**
 * MutationObserver gives only the old value. For multiple writes in one delivery, the next
 * record's old value is the result of this write, even if the attribute is gone by delivery.
 */
export function upgradeLogs(records: MutationRecord[]) {
  const values = new Map<Element, Map<string, string | null>>()
  const logs: string[] = []
  for (let index = records.length - 1; index >= 0; index -= 1) {
    const record = records[index]
    const { attributeName: name, oldValue } = record
    if (!name) continue
    const element = record.target as Element
    let next = values.get(element)
    if (!next) values.set(element, (next = new Map()))
    const after = next.has(name) ? next.get(name)! : element.getAttribute(name)
    next.set(name, oldValue)
    if (oldValue === null) continue
    const change = transition(element, name, oldValue, after)
    logs.unshift(`${element.localName}: the upgrade ${change ?? `wrote ${name} again`}`)
  }
  return logs
}
