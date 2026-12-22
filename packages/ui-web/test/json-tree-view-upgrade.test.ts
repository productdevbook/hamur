import { expect, it } from 'vitest'

// Keep this file's browser registry fresh until the server document is in place.
it('keeps the focused server row while the Virtualizer registers before its JSON tree', async () => {
  const tree = 'hamur-json-tree-view'
  const list = 'hamur-virtualizer'
  expect(customElements.get(tree)).toBeUndefined()
  expect(customElements.get(list)).toBeUndefined()
  const host = document.createElement('div')
  const item = (attrs = '', key = '', value = '') =>
    `<${tree}-item ${attrs}><${tree}-item-content><${tree}-key>${key}</${tree}-key><${tree}-value>${value}</${tree}-value></${tree}-item-content></${tree}-item>`
  host.innerHTML = `<${tree} virtualized aria-label="Data" value='{"name":"Ada"}'>
    <template>${item()}</template>
    <${list}><${list}-spacer></${list}-spacer><${list}-window><${list}-row data-index="0">${item('tabindex="0"', 'name', '"Ada"')}</${list}-row></${list}-window></${list}>
  </${tree}>`
  document.body.append(host)
  const virtualizer = host.querySelector(list)!
  const row = host.querySelector(`${list}-row`)!
  const focused = host.querySelector<HTMLElement>(`${tree}-item`)!
  const writes: MutationRecord[] = []
  const observer = new MutationObserver((batch) => writes.push(...batch))
  observer.observe(virtualizer, { attributeFilter: ['data-empty'] })
  try {
    focused.focus()
    expect(document.activeElement).toBe(focused)
    await import('../src/virtualizer/index')
    const { instanceOf } = await import('../src/internals/primitive')
    expect(customElements.get(list)).toBeDefined()
    expect(instanceOf(virtualizer)).toBeUndefined()
    expect(customElements.get(tree)).toBeUndefined()
    expect(virtualizer.contains(row)).toBe(true)
    expect(document.activeElement).toBe(focused)

    await import('../src/json-tree-view/index')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(instanceOf(virtualizer)).toBeDefined()
    expect(writes).toHaveLength(0)
    expect(virtualizer.querySelector(`${list}-row`)).toBe(row)
    expect(document.activeElement).toBe(focused)
    expect(focused.getAttribute('role')).toBe('treeitem')
    expect(virtualizer.querySelectorAll(`${tree}-item`)).toHaveLength(1)
    const root = host.querySelector<HTMLElement & { value: unknown }>(tree)!
    root.value = { name: 'Grace' }
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(focused.querySelector(`${tree}-value`)?.textContent).toBe('"Grace"')
  } finally {
    observer.disconnect()
    host.remove()
  }
})
