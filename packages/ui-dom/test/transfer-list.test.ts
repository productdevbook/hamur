// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reset as resetWarnings } from '@hamur/ui-utils/warn'
import { ListboxController } from '../src/listbox'
import { TransferListController } from '../src/transfer-list'
import type { TransferListControllerParams } from '../src/transfer-list'

const ITEMS = ['Leather seats', 'Front seat warmers', 'Sunroof']

let warnSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.useFakeTimers()
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  document.body.innerHTML = ''
  warnSpy.mockRestore()
  vi.useRealTimers()
  resetWarnings()
})

function setup(overrides: Partial<TransferListControllerParams> = {}) {
  const state = {
    value: [] as unknown[],
    selection: { source: [] as unknown[], target: [] as unknown[] },
    query: { source: '', target: '' },
  }
  const setValue = vi.fn((value: unknown[], details: any) => {
    if (!details.isCanceled) {
      state.value = value
    }
  })
  const setSelection = vi.fn((side: 'source' | 'target', selection: unknown[]) => {
    state.selection[side] = selection
  })
  const setQuery = vi.fn((side: 'source' | 'target', query: string) => {
    state.query[side] = query
  })
  const params = (): TransferListControllerParams => ({
    items: ITEMS,
    value: state.value,
    defaultValue: [],
    comparer: Object.is,
    isItemDisabled: undefined,
    itemToStringLabel: String,
    filter: undefined,
    reorderable: false,
    allowDrag: false,
    moveOnDoubleClick: true,
    disabled: false,
    readOnly: false,
    labels: undefined,
    direction: 'ltr',
    form: undefined,
    controlled: false,
    hasValueChangeHandler: false,
    setValue,
    getSelection: (side) => state.selection[side],
    setSelection,
    getDefaultSelection: () => [],
    getQuery: (side) => state.query[side],
    setQuery,
    getDefaultQuery: () => '',
    ...overrides,
  })
  const controller = new TransferListController(params)
  const root = document.createElement('div')
  root.setAttribute('aria-label', 'Upgrades')
  const status = document.createElement('div')
  const lists = {
    source: document.createElement('div'),
    target: document.createElement('div'),
  }
  const labels = { source: document.createElement('div'), target: document.createElement('div') }
  labels.source.textContent = 'Available'
  labels.target.textContent = 'Chosen'
  root.append(labels.source, lists.source, labels.target, lists.target, status)
  document.body.append(root)
  controller.setStatusElement(status)
  const options = {
    orientation: 'vertical' as const,
    virtualized: false,
    selectionControlled: false,
    hasSelectionChangeHandler: false,
    onItemHighlighted: undefined,
  }
  ;(['source', 'target'] as const).forEach((side) => {
    controller.registerList(side, lists[side], () => options)
    controller.registerLabel(side, labels[side])
  })
  const unregisterAction = controller.registerAction()
  function renderItems() {
    const snapshot = controller.getSnapshot()
    const elements: Record<string, HTMLElement> = {}
    ;(['source', 'target'] as const).forEach((side) => {
      lists[side].replaceChildren()
      snapshot.shown[side].forEach((item) => {
        const element = document.createElement('div')
        element.tabIndex = -1
        element.textContent = String(item)
        lists[side].append(element)
        controller.registerItem(side, element, item)
        elements[String(item)] = element
      })
    })
    return elements
  }
  controller.mount(root)
  return {
    controller,
    state,
    setValue,
    setSelection,
    setQuery,
    root,
    lists,
    status,
    renderItems,
    unregisterAction,
  }
}

function key(element: Element, name: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  element.dispatchEvent(event)
  return event
}

describe('TransferListController', () => {
  it('derives the shown items, the empty sides and the applicable actions', () => {
    const { controller, state } = setup()
    const first = controller.getSnapshot()
    expect(first.shown).toEqual({ source: ITEMS, target: [] })
    expect(first.empty).toEqual({ source: false, target: true })
    expect(first.applicable.moveAllToTarget).toBe(true)
    expect(first.applicable.moveToTarget).toBe(false)
    expect(controller.getSnapshot()).toBe(first)
    state.selection.source = ['Sunroof']
    expect(controller.getSnapshot().applicable.moveToTarget).toBe(true)
  })

  it('moves the focused item on Enter in the capture phase, before a bubbling handler', () => {
    const { lists, renderItems, setValue, state, controller, status } = setup()
    const items = renderItems()
    const bubbling = vi.fn((event: KeyboardEvent) => event.defaultPrevented)
    lists.source.addEventListener('keydown', bubbling)
    items.Sunroof.focus()
    const event = key(items.Sunroof, 'Enter')
    expect(event.defaultPrevented).toBe(true)
    expect(bubbling.mock.results[0].value).toBe(true)
    expect(setValue).toHaveBeenCalledWith(
      ['Sunroof'],
      expect.objectContaining({ reason: 'keyboard', action: 'moveToTarget', from: 'source' }),
    )
    const next = renderItems()
    controller.sync()
    expect(state.value).toEqual(['Sunroof'])
    expect(document.activeElement).toBe(next['Front seat warmers'])
    expect(status.textContent).toBe('Sunroof moved to Chosen')
  })

  it('leaves Delete in the available list and Alt+Down without reorderable alone', () => {
    const { renderItems, setValue } = setup({ value: ['Sunroof'] })
    const items = renderItems()
    expect(key(items['Leather seats'], 'Delete').defaultPrevented).toBe(false)
    expect(key(items.Sunroof, 'ArrowDown', { altKey: true }).defaultPrevented).toBe(false)
    expect(setValue).not.toHaveBeenCalled()
  })

  it('says nothing and keeps focus when the change is canceled', () => {
    const { renderItems, controller, status } = setup({
      setValue: (_value, details) => details.cancel(),
    })
    const items = renderItems()
    items.Sunroof.focus()
    key(items.Sunroof, 'Enter')
    controller.sync()
    expect(document.activeElement).toBe(items.Sunroof)
    expect(status.textContent).toBe('')
  })

  it('prunes a selection the query hides, with reason none', () => {
    const { controller, state, setSelection } = setup()
    state.selection.source = ['Sunroof', 'Leather seats']
    state.query.source = 'sun'
    controller.sync()
    expect(setSelection).toHaveBeenCalledWith(
      'source',
      ['Sunroof'],
      expect.objectContaining({ reason: 'none' }),
    )
  })

  it('announces the filter result 500 ms after the last change while the Filter has focus', () => {
    const { controller, state, root, status } = setup()
    const input = document.createElement('input')
    root.append(input)
    controller.registerFilter('source', input)
    input.focus()
    state.query.source = 'seat'
    controller.onQueryChange('source')
    vi.advanceTimersByTime(499)
    expect(status.textContent).toBe('')
    vi.advanceTimersByTime(1)
    expect(status.textContent).toBe('2 items shown')
  })

  it('commits the defaults one task after a form reset that was not prevented', () => {
    const { controller, setValue, root, state } = setup({ defaultValue: ['Sunroof'] })
    const form = document.createElement('form')
    document.body.append(form)
    form.append(root)
    controller.dispose()
    controller.mount(root)
    form.dispatchEvent(new Event('reset', { cancelable: true }))
    expect(setValue).not.toHaveBeenCalled()
    vi.advanceTimersByTime(0)
    expect(state.value).toEqual(['Sunroof'])
    const prevented = new Event('reset', { cancelable: true })
    prevented.preventDefault()
    state.value = []
    form.dispatchEvent(prevented)
    vi.advanceTimersByTime(0)
    expect(state.value).toEqual([])
  })

  it('removes the capture listeners on dispose and can be disposed twice', () => {
    const { controller, renderItems, setValue } = setup()
    const items = renderItems()
    controller.dispose()
    controller.dispose()
    expect(key(items.Sunroof, 'Enter').defaultPrevented).toBe(false)
    expect(setValue).not.toHaveBeenCalled()
  })

  it('moves with an imperative action and says whether it applied', () => {
    const { controller, state } = setup()
    expect(controller.move('moveToTarget', 'imperative-action')).toBe(false)
    expect(controller.move('moveAllToTarget', 'imperative-action')).toBe(true)
    expect(state.value).toEqual(ITEMS)
  })

  it('warns one tick after mount for a group without a name and a Root without an Action', () => {
    const { root, controller, unregisterAction } = setup()
    unregisterAction()
    root.removeAttribute('aria-label')
    controller.dispose()
    controller.mount(root)
    expect(warnSpy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(0)
    const messages = warnSpy.mock.calls.map((call) => String(call[0])).join('\n')
    expect(messages).toContain('TransferList.Root')
    expect(messages).toContain('accessible name')
    expect(messages).toContain('TransferList.Action')
  })
})

describe('ListboxController guard', () => {
  it('ignores a key whose default an earlier handler prevented', () => {
    const commit = vi.fn()
    const controller = new ListboxController(() => ({
      multiple: true,
      readOnly: false,
      disabled: false,
      orientation: 'vertical',
      loopFocus: true,
      direction: 'ltr',
      isItemEqualToValue: Object.is,
      getValue: () => [],
      commit,
    }))
    const item = document.createElement('div')
    document.body.append(item)
    controller.registerItem(item, () => ({ value: 'a', disabled: false }))
    const prevented = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })
    prevented.preventDefault()
    Object.defineProperty(prevented, 'target', { value: item })
    controller.onKeyDown(prevented as any)
    expect(commit).not.toHaveBeenCalled()
    const plain = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })
    Object.defineProperty(plain, 'target', { value: item })
    controller.onKeyDown(plain as any)
    expect(commit).toHaveBeenCalledTimes(1)
  })
})
