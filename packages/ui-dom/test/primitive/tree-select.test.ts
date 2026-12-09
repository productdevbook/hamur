// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('treeSelectPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let treeSelect: typeof import('../../src/tree-select')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    treeSelect = await import('../../src/tree-select')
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

  /** An open tree select whose popover is a spy, with the items `a` and `b` in its tree. */
  const files = (options: Record<string, unknown> = {}) => {
    const setOpen = vi.fn()
    const all = { open: true, popover: { getPopup: () => null, setOpen }, ...options }
    const instance = k.kernel.createInstance(treeSelect.treeSelectPrimitive, {
      host: k.testHost.host(),
      options: all,
    })
    const tree = render(instance, 'tree', 'div', { id: 'files', 'aria-label': 'Files' }).element
    const item = (value: string) => {
      const element = render(
        instance,
        'item',
        'div',
        { key: value, value, parent: null, level: 1, contentId: `content-${value}` },
        tree,
      ).element
      const row = { key: value, value, level: 1, active: false, contentId: `content-${value}` }
      const text = render(instance, 'itemText', 'span', { key: `t-${value}`, row }, element)
      text.element.textContent = value.toUpperCase()
      return element
    }
    const items = { a: item('a'), b: item('b') }
    return { instance, tree, items, setOpen, all }
  }

  it('names the tree by its id on the Trigger while open', async () => {
    const { instance, tree } = files()
    await flush()
    expect(tree.getAttribute('role')).toBe('tree')
    expect(tree.id).toBe('files')
    const attrs = treeSelect.getTreeSelectTriggerAttrs(instance as never, {})
    expect(attrs.role).toBe('combobox')
    expect(attrs['aria-haspopup']).toBe('tree')
    expect(attrs['aria-expanded']).toBe(true)
    expect(attrs['aria-controls']).toBe('files')
  })

  it('selects an item, shows its text in the Value and closes a single tree select', async () => {
    const onValueChange = vi.fn()
    const { instance, items, setOpen } = files({ onValueChange })
    const value = render(instance, 'value', 'span').element
    await flush()
    expect(value.hasAttribute('data-placeholder')).toBe(true)
    items.b.click()
    expect(onValueChange.mock.calls[0][0]).toBe('b')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(setOpen).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'item-press' }))
    await flush()
    expect(value.hasAttribute('data-placeholder')).toBe(false)
    expect(treeSelect.treeSelectValueText(instance.state, instance.options)).toBe('B')
  })

  it('filters the tree with the Input and shows Empty when nothing matches', async () => {
    const { instance, tree, items } = files()
    const input = render(instance, 'input', 'input', {}, tree.parentElement!)
      .element as HTMLInputElement
    await flush()
    expect(items.a.getAttribute('tabindex')).toBe(null)
    input.value = 'zz'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(input.value).toBe('zz')
    expect(items.a.hasAttribute('hidden')).toBe(true)
    const empty = render(instance, 'empty', 'div').element
    expect(empty.isConnected).toBe(true)
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    input.dispatchEvent(escape)
    await flush()
    expect(escape.defaultPrevented).toBe(true)
    expect(input.getAttribute('value')).toBe('')
    expect(items.a.hasAttribute('hidden')).toBe(false)
  })

  it('clears the value with Clear, unless read only', async () => {
    const onValueChange = vi.fn()
    const { instance, all } = files({ defaultValue: 'a', onValueChange })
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

  it('cancels an open request while disabled and touches nothing', () => {
    const { instance } = files({ disabled: true })
    const notify = vi.fn()
    const details = { reason: 'trigger-press', isCanceled: false, cancel: vi.fn() }
    ;(instance.api as any).openChange(true, details, notify)
    expect(details.cancel).toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })
})
