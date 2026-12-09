// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

const CHILDREN: Record<string, string[]> = { asia: ['japan'], japan: ['tokyo'], europe: ['paris'] }

describe('cascaderPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let cascader: typeof import('../../src/cascader')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    cascader = await import('../../src/cascader')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (
    instance: unknown,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance as never, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }

  /** An open cascader whose popover is a spy, with the columns of its open path rendered. */
  const places = (options: Record<string, unknown> = {}) => {
    const setOpen = vi.fn()
    const all = {
      open: true,
      popover: { getPopup: () => null, setOpen },
      items: ['asia', 'europe'],
      getItemChildren: (item: string) => CHILDREN[item],
      itemToStringLabel: (item: string) => item.toUpperCase(),
      ...options,
    }
    const instance = k.kernel.createInstance(cascader.cascaderPrimitive, {
      host: k.testHost.host(),
      options: all,
    })
    const tree = render(instance, 'columns', 'div', {
      id: 'places',
      'aria-label': 'Places',
    }).element
    const items: Record<string, HTMLElement> = {}
    const columns = cascader.cascaderColumnsOf(instance.state, instance.options)
    for (const column of columns) {
      const element = render(
        instance,
        'column',
        'div',
        { key: `c${column.level}`, column, treeId: 'places' },
        tree,
      ).element
      for (const value of column.items as string[]) {
        items[value] = render(
          instance,
          'item',
          'div',
          { key: value, value, column, treeId: 'places', id: `item-${value}` },
          element,
        ).element as HTMLElement
      }
    }
    return { instance, tree, items, setOpen, all }
  }

  it('renders the open path as a tree the Trigger controls while open', async () => {
    const { instance, tree, items } = places()
    await flush()
    expect(tree.getAttribute('role')).toBe('tree')
    expect(items.asia.getAttribute('role')).toBe('treeitem')
    expect(items.asia.getAttribute('aria-expanded')).toBe('true')
    expect(items.asia.getAttribute('aria-owns')).toBe('places-column-2')
    expect(items.europe.getAttribute('aria-expanded')).toBe('false')
    const attrs = cascader.getCascaderTriggerAttrs(instance as never, {})
    expect(attrs.role).toBe('combobox')
    expect(attrs['aria-haspopup']).toBe('tree')
    expect(attrs['aria-controls']).toBe('places')
  })

  it('chooses a leaf, shows its path in the Value and closes', async () => {
    const onValueChange = vi.fn()
    const { instance, setOpen } = places({ highlightedValue: 'tokyo', onValueChange })
    const value = render(instance, 'value', 'span', { id: 'value' }).element
    await flush()
    expect(value.hasAttribute('data-placeholder')).toBe(true)
    const columns = cascader.cascaderColumnsOf(instance.state, instance.options)
    const leaf = columns[2]
    const tokyo = render(
      instance,
      'item',
      'div',
      { key: 'tokyo', value: 'tokyo', column: leaf, treeId: 'places' },
      document.body,
    ).element as HTMLElement
    tokyo.click()
    expect(onValueChange.mock.calls[0][0]).toBe('tokyo')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(setOpen).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'item-press' }))
    await flush()
    expect(value.hasAttribute('data-placeholder')).toBe(false)
    expect(cascader.cascaderValueText(instance.state, instance.options)).toBe(
      'ASIA / JAPAN / TOKYO',
    )
  })

  it('shows the results for the Input text and clears it with Escape', async () => {
    const { instance, tree } = places()
    const input = render(instance, 'input', 'input', { inPopup: true }).element as HTMLInputElement
    await flush()
    expect(tree.hasAttribute('data-filtering')).toBe(false)
    input.value = 'tok'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(tree.hasAttribute('data-filtering')).toBe(true)
    const columns = cascader.cascaderColumnsOf(instance.state, instance.options)
    expect(columns).toHaveLength(1)
    expect(columns[0].results).toBe(true)
    expect(columns[0].items).toEqual(['tokyo'])
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    input.dispatchEvent(escape)
    await flush()
    expect(escape.defaultPrevented).toBe(true)
    expect(input.getAttribute('value')).toBe('')
    expect(tree.hasAttribute('data-filtering')).toBe(false)
  })

  it('clears the value with Clear, which is disabled while read only', async () => {
    const onValueChange = vi.fn()
    const { instance, all } = places({ value: 'tokyo', onValueChange })
    const clear = render(instance, 'clear', 'button').element as HTMLButtonElement
    await flush()
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    clear.click()
    expect(onValueChange).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ reason: 'clear-press' }),
    )
    instance.update({ ...all, readOnly: true } as never)
    await flush()
    expect(clear.hasAttribute('data-disabled')).toBe(true)
  })

  it('cancels an open request while disabled', () => {
    const { instance } = places({ disabled: true })
    const notify = vi.fn()
    const details = { reason: 'trigger-press', isCanceled: false, cancel: vi.fn() }
    ;(instance.api as any).openChange(true, details, notify)
    expect(details.cancel).toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })
})
