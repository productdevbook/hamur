// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

const ITEMS = ['Leather seats', 'Sunroof', 'Roof rack']

describe('transferListPrimitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let tl: typeof import('../../src/transfer-list-primitive')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    tl = await import('../../src/transfer-list-primitive')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (
    instance: any,
    slot: string,
    tag: string,
    props: Record<string, unknown> = {},
    parent?: Element,
  ) => {
    const part = mount(instance, slot, { tag, props, container: () => parent })
    unmounts.push(part.unmount)
    return part
  }

  /** A Root with both sides' Lists (one item part per shown item) and the four move Actions. */
  function transferList(options: Record<string, unknown> = {}, sourceOptions = {}) {
    const instance = k.kernel.createInstance(tl.transferListPrimitive, {
      host: k.testHost.host(),
      options: { items: ITEMS, ...options },
    })
    const root = render(instance, 'root', 'div')
    const lists = {} as Record<'source' | 'target', any>
    const sides = {} as Record<'source' | 'target', Element>
    for (const side of ['source', 'target'] as const) {
      sides[side] = render(instance, side, 'div', {}, root.element).element
      render(instance, 'label', 'div', { key: side, side, id: `${side}-label` }, sides[side])
      lists[side] = k.kernel.createInstance(tl.transferListListPrimitive, {
        host: k.testHost.host(),
        options: {
          root: instance,
          side,
          listId: `${side}-list`,
          emptyId: `${side}-empty`,
          ...(side === 'source' ? sourceOptions : {}),
        },
      })
      render(lists[side], 'root', 'div', {}, sides[side])
      render(instance, 'empty', 'div', { key: side, side, emptyId: `${side}-empty` }, sides[side])
    }
    const actions = Object.fromEntries(
      ['moveToTarget', 'moveAllToTarget', 'moveToSource', 'moveAllToSource'].map((action) => [
        action,
        render(instance, 'action', 'button', { key: action, action }, root.element).element,
      ]),
    ) as Record<string, HTMLButtonElement>
    const items = (side: 'source' | 'target') => {
      const list = document.getElementById(`${side}-list`)!
      list.replaceChildren()
      return tl
        .transferListShownOf(lists[side].state as never, lists[side].options as never)
        .map((item) => {
          const part = render(lists[side], 'item', 'div', { key: item, value: item }, list)
          part.element.textContent = String(item)
          return part.element
        })
    }
    return { instance, root, lists, sides, actions, items }
  }

  it('names each List by its Label and describes the empty List by its Empty', () => {
    const { lists } = transferList({ defaultValue: [] })
    const target = document.getElementById('target-list')!
    expect(target.getAttribute('aria-labelledby')).toBe('target-label')
    expect(target.getAttribute('aria-describedby')).toBe('target-empty')
    expect(target.getAttribute('tabindex')).toBe('0')
    expect(document.getElementById('target-empty')).not.toBe(null)
    expect(document.getElementById('source-list')!.hasAttribute('aria-describedby')).toBe(false)
    expect(lists.source.state.selection).toEqual([])
  })

  it('moves the source selection to the target with Add, in items order', () => {
    const onValueChange = vi.fn()
    const { instance, actions, items, lists } = transferList(
      { defaultValue: [], onValueChange },
      { defaultSelection: ['Roof rack', 'Leather seats'] },
    )
    items('source')
    expect(actions.moveToTarget.hasAttribute('data-disabled')).toBe(false)
    actions.moveToTarget.click()
    instance.api.sync()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['Leather seats', 'Roof rack'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(
      tl.transferListShownOf(lists.target.state as never, lists.target.options as never),
    ).toEqual(['Leather seats', 'Roof rack'])
    expect(lists.source.state.selection).toEqual([])
  })

  it('selects with a click through the listbox engine and enables Add', () => {
    const onSelectionChange = vi.fn()
    const { actions, items } = transferList({ defaultValue: [] }, { onSelectionChange })
    expect(actions.moveToTarget.getAttribute('data-disabled')).toBe('')
    const [leather] = items('source')
    leather.click()
    expect(onSelectionChange.mock.calls.at(-1)?.[0]).toEqual(['Leather seats'])
    expect(leather.getAttribute('aria-selected')).toBe('true')
    expect(actions.moveToTarget.hasAttribute('data-disabled')).toBe(false)
  })

  it('filters a side with the uncontrolled query and prunes the hidden selection', () => {
    const { instance, lists, sides } = transferList(
      { defaultValue: [] },
      { defaultSelection: ['Sunroof'] },
    )
    const filter = render(
      instance,
      'filter',
      'input',
      { key: 'source', side: 'source', listId: 'source-list' },
      sides.source,
    ).element as HTMLInputElement
    expect(filter.getAttribute('aria-controls')).toBe('source-list')
    filter.value = 'seat'
    filter.dispatchEvent(new Event('input', { bubbles: true }))
    expect(filter.getAttribute('value')).toBe('seat')
    expect(filter.getAttribute('data-filtered')).toBe('')
    expect(
      tl.transferListShownOf(lists.source.state as never, lists.source.options as never),
    ).toEqual(['Leather seats'])
    expect(lists.source.state.selection).toEqual([])
  })

  it('disables moveUp while the selected Item is first in the target', () => {
    const { instance, root, items } = transferList({
      reorderable: true,
      defaultValue: ['Roof rack', 'Sunroof'],
    })
    const moveUp = render(
      instance,
      'action',
      'button',
      { key: 'moveUp', action: 'moveUp' },
      root.element,
    ).element
    const moveDown = render(
      instance,
      'action',
      'button',
      { key: 'moveDown', action: 'moveDown' },
      root.element,
    ).element
    const [rack] = items('target')
    expect(moveUp.getAttribute('aria-disabled')).toBe('true')
    rack.click()
    expect(rack.getAttribute('aria-selected')).toBe('true')
    expect(moveUp.getAttribute('aria-disabled')).toBe('true')
    expect(moveDown.getAttribute('aria-disabled')).toBe('false')
  })

  it('holds a disabled transfer list and its Actions', () => {
    const { root, actions } = transferList({ disabled: true, defaultValue: ['Sunroof'] })
    expect(root.element.getAttribute('aria-disabled')).toBe('true')
    expect(root.element.getAttribute('data-disabled')).toBe('')
    expect(actions.moveAllToSource.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById('source-list')!.getAttribute('aria-disabled')).toBe('true')
  })
})
