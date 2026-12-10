// @vitest-environment jsdom
import {
  createChangeEventDetails,
  defaultItemEquality,
  INITIAL_LAST_HIGHLIGHT,
  REASONS,
} from '@hamur/ui-core'
import type { ChangeEventDetails, ReactiveHost } from '@hamur/ui-core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ComboboxRootController, createComboboxValueState } from '../src/combobox'
import type {
  ComboboxAutofillParams,
  ComboboxInputValueParams,
  ComboboxRootParams,
  ComboboxSelectedIndexInput,
  ComboboxValueProps,
} from '../src/combobox'

function createStore(initial: { selectedValue: any; inputInsidePopup?: boolean }) {
  const state = {
    selectedValue: initial.selectedValue,
    inputInsidePopup: initial.inputInsidePopup ?? false,
    inputElement: null as HTMLInputElement | null,
    open: true,
    activeIndex: null as number | null,
    selectedIndex: null as number | null,
    listElement: null as HTMLElement | null,
    virtualized: false,
    forceMounted: false,
  }
  return {
    state,
    set: vi.fn((key: 'selectedValue' | 'activeIndex' | 'forceMounted', value: any) => {
      state[key] = value
    }),
    update: vi.fn((values: { activeIndex?: number | null; selectedIndex?: number | null }) => {
      Object.assign(state, values)
    }),
    setOpen: vi.fn((open: boolean, _eventDetails: ChangeEventDetails<any>) => {
      state.open = open
    }),
  }
}

function setup(
  overrides: Partial<ComboboxRootParams> = {},
  storeInit: { selectedValue: any; inputInsidePopup?: boolean } = { selectedValue: null },
) {
  document.body.innerHTML =
    '<form><input id="input" /><input id="hidden" /></form><div id="popup"><div id="item"></div><a id="link"></a></div>'
  const input = document.getElementById('input') as HTMLInputElement
  const hidden = document.getElementById('hidden') as HTMLInputElement
  const popup = document.getElementById('popup') as HTMLElement
  const item = document.getElementById('item') as HTMLElement
  const link = document.getElementById('link') as HTMLAnchorElement
  const store = createStore(storeInit)
  const params: ComboboxRootParams = {
    selectionMode: 'single',
    fillInputOnItemPress: true,
    isItemEqualToValue: defaultItemEquality,
    selectedValue: storeInit.selectedValue,
    controlledSelectedValue: undefined,
    onSelectedValueChange: vi.fn(),
    setUncontrolledSelectedValue: vi.fn(),
    setInputValue: vi.fn(),
    stringifyValueLabel: (value) => (value == null ? '' : `label:${String(value)}`),
    popupElement: () => popup,
    inputElement: () => input,
    hiddenInputElement: () => hidden,
    selectionEventRef: { current: null },
    pendingQueryHighlight: () => null,
    onItemHighlighted: vi.fn(),
    valuesRef: { current: ['a', 'b', 'c'] },
    pointerDownItemRef: { current: null },
    ...overrides,
  }
  const controller = new ComboboxRootController(() => params, store)
  return { controller, params, store, input, hidden, item, link }
}

function click(target: HTMLElement) {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true })
  // jsdom cannot follow a link.
  event.preventDefault()
  target.dispatchEvent(event)
  return event
}

function indexInput(
  overrides: Partial<ComboboxSelectedIndexInput> = {},
): ComboboxSelectedIndexInput {
  return {
    open: false,
    closeQuery: null,
    selectionMode: 'single',
    selectedValue: 'b',
    multiple: false,
    isItemEqualToValue: defaultItemEquality,
    hasItems: true,
    flatFilteredValues: ['a', 'b', 'c'],
    ...overrides,
  }
}

const cancel = (_value: any, eventDetails: ChangeEventDetails<any>) => eventDetails.cancel()

describe('ComboboxRootController', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  describe('setSelectedValue', () => {
    it('calls onSelectedValueChange, sets the state and mirrors it into the store', () => {
      const { controller, params, store } = setup()
      const details = createChangeEventDetails(REASONS.itemPress)

      controller.setSelectedValue('a', details)

      expect(params.onSelectedValueChange).toHaveBeenCalledWith('a', details)
      expect(params.setUncontrolledSelectedValue).toHaveBeenCalledWith('a')
      expect(store.state.selectedValue).toBe('a')
    })

    it('changes nothing when onSelectedValueChange cancels the change', () => {
      const { controller, params, store } = setup({ onSelectedValueChange: vi.fn(cancel) })

      controller.setSelectedValue('a', createChangeEventDetails(REASONS.itemPress))

      expect(params.onSelectedValueChange).toHaveBeenCalledTimes(1)
      expect(params.setUncontrolledSelectedValue).not.toHaveBeenCalled()
      expect(store.set).not.toHaveBeenCalled()
      expect(store.state.selectedValue).toBe(null)
      expect(params.setInputValue).not.toHaveBeenCalled()
    })

    it('keeps a controlled value in the store until the consumer passes another', () => {
      const { controller, store } = setup({ controlledSelectedValue: 'held' })

      controller.setSelectedValue('a', createChangeEventDetails(REASONS.itemPress))

      expect(store.set).toHaveBeenCalledWith('selectedValue', 'held')
      expect(store.state.selectedValue).toBe('held')
    })

    it('fills the input with the label in single mode when the input is outside the popup', () => {
      const { controller, params } = setup()
      const event = new MouseEvent('click')

      controller.setSelectedValue('a', createChangeEventDetails(REASONS.itemPress, event))

      expect(params.setInputValue).toHaveBeenCalledTimes(1)
      const [value, details] = vi.mocked(params.setInputValue).mock.calls[0]
      expect(value).toBe('label:a')
      expect(details.reason).toBe(REASONS.itemPress)
      expect(details.event).toBe(event)
    })

    it('does not fill the input in single mode when the input is inside the popup', () => {
      const { controller, params } = setup({}, { selectedValue: null, inputInsidePopup: true })

      controller.setSelectedValue('a', createChangeEventDetails(REASONS.itemPress))

      expect(params.setInputValue).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'fills', fillInputOnItemPress: true, calls: 1 },
      { name: 'does not fill', fillInputOnItemPress: false, calls: 0 },
    ])(
      '$name the input in none mode with fillInputOnItemPress $fillInputOnItemPress',
      ({ fillInputOnItemPress, calls }) => {
        const { controller, params } = setup({ selectionMode: 'none', fillInputOnItemPress })

        controller.setSelectedValue('a', createChangeEventDetails(REASONS.itemPress))

        expect(params.setInputValue).toHaveBeenCalledTimes(calls)
      },
    )
  })

  describe('handleSelection', () => {
    it('selects the item and closes in single mode', () => {
      const { controller, params, store, item } = setup()

      controller.handleSelection(click(item), 'a')

      expect(params.onSelectedValueChange).toHaveBeenCalledTimes(1)
      expect(vi.mocked(params.onSelectedValueChange).mock.calls[0][1].reason).toBe(
        REASONS.itemPress,
      )
      expect(store.state.selectedValue).toBe('a')
      expect(store.setOpen).toHaveBeenCalledWith(false, expect.anything())
    })

    it('stays open when the change is canceled in single mode', () => {
      const { controller, store, item } = setup({ onSelectedValueChange: vi.fn(cancel) })

      controller.handleSelection(click(item), 'a')

      expect(store.setOpen).not.toHaveBeenCalled()
      expect(store.state.selectedValue).toBe(null)
    })

    it('uses the pending selection event once', () => {
      const { controller, params, item } = setup()
      const pointerDown = new MouseEvent('pointerdown')
      params.selectionEventRef.current = pointerDown

      controller.handleSelection(click(item), 'a')

      expect(vi.mocked(params.onSelectedValueChange).mock.calls[0][1].event).toBe(pointerDown)
      expect(params.selectionEventRef.current).toBe(null)
    })

    it('lets a link handle the press, closing for an in-page link', () => {
      const { controller, params, store, link } = setup()

      link.setAttribute('href', '/elsewhere')
      controller.handleSelection(click(link), 'a')
      expect(store.setOpen).not.toHaveBeenCalled()

      link.setAttribute('href', '#section')
      controller.handleSelection(click(link), 'a')
      expect(store.setOpen).toHaveBeenCalledTimes(1)

      expect(params.onSelectedValueChange).not.toHaveBeenCalled()
    })

    it('toggles an item in multiple mode from the selected value in params', () => {
      const { controller, params, store, item } = setup(
        { selectionMode: 'multiple', selectedValue: ['a'] },
        { selectedValue: ['a'] },
      )

      controller.handleSelection(click(item), 'b')
      expect(store.state.selectedValue).toEqual(['a', 'b'])

      params.selectedValue = store.state.selectedValue
      controller.handleSelection(click(item), 'a')
      expect(store.state.selectedValue).toEqual(['b'])

      // Without a filter, the popup stays open.
      expect(store.setOpen).not.toHaveBeenCalled()
      expect(params.setInputValue).not.toHaveBeenCalled()
    })

    it('clears the filter and keeps the added item highlighted when the input is inside the popup', () => {
      const pending: { toggledValue?: any } = {}
      const { controller, params, store, input, item } = setup(
        { selectionMode: 'multiple', selectedValue: [], pendingQueryHighlight: () => pending },
        { selectedValue: [], inputInsidePopup: true },
      )
      input.value = 'b'

      controller.handleSelection(click(item), 'b')

      expect(params.setInputValue).toHaveBeenCalledTimes(1)
      const [value, details] = vi.mocked(params.setInputValue).mock.calls[0]
      expect(value).toBe('')
      expect(details.reason).toBe(REASONS.inputClear)
      expect((details as any).isItemPress).toBe(true)
      expect(pending.toggledValue).toBe('b')
      expect(store.setOpen).not.toHaveBeenCalled()
    })

    it('does not keep a removed item highlighted through the clear', () => {
      const pending: { toggledValue?: any } = {}
      const { controller, input, item } = setup(
        { selectionMode: 'multiple', selectedValue: ['b'], pendingQueryHighlight: () => pending },
        { selectedValue: ['b'], inputInsidePopup: true },
      )
      input.value = 'b'

      controller.handleSelection(click(item), 'b')

      expect(pending.toggledValue).toBe(undefined)
    })

    it('closes after a filtered press when the input is outside the popup', () => {
      const { controller, params, store, input, item } = setup(
        { selectionMode: 'multiple', selectedValue: [] },
        { selectedValue: [] },
      )
      input.value = 'b'

      controller.handleSelection(click(item), 'b')

      expect(store.setOpen).toHaveBeenCalledWith(false, expect.anything())
      expect(params.setInputValue).not.toHaveBeenCalled()
    })

    it('neither clears the filter nor closes when the change is canceled in multiple mode', () => {
      const { controller, params, store, input, item } = setup(
        { selectionMode: 'multiple', selectedValue: [], onSelectedValueChange: vi.fn(cancel) },
        { selectedValue: [] },
      )
      input.value = 'b'

      controller.handleSelection(click(item), 'b')

      expect(store.setOpen).not.toHaveBeenCalled()
      expect(params.setInputValue).not.toHaveBeenCalled()
      expect(store.state.selectedValue).toEqual([])
    })
  })

  describe('requestSubmit', () => {
    it('submits the form of the hidden input', () => {
      const { controller, hidden } = setup()
      const requestSubmit = vi.spyOn(hidden.form!, 'requestSubmit').mockImplementation(() => {})

      controller.requestSubmit()

      expect(requestSubmit).toHaveBeenCalledTimes(1)
    })

    it('falls back to the form of the store input', () => {
      const { controller, store, input } = setup({ hiddenInputElement: () => null })
      store.state.inputElement = input
      const requestSubmit = vi.spyOn(input.form!, 'requestSubmit').mockImplementation(() => {})

      controller.requestSubmit()

      expect(requestSubmit).toHaveBeenCalledTimes(1)
    })

    it('does nothing without a form', () => {
      const { controller } = setup({ hiddenInputElement: () => null })

      expect(() => controller.requestSubmit()).not.toThrow()
    })
  })

  describe('emitHighlight', () => {
    it('reports the item and its index, and remembers it', () => {
      const { controller, params } = setup()
      const event = new Event('mousemove')

      controller.emitHighlight('b', 1, REASONS.pointer, event)

      expect(params.onItemHighlighted).toHaveBeenCalledTimes(1)
      expect(params.onItemHighlighted).toHaveBeenCalledWith('b', {
        reason: REASONS.pointer,
        event,
        index: 1,
      })
      expect(controller.lastHighlight).toEqual({ value: 'b', index: 1 })
    })

    it('does not report a clear when nothing was highlighted', () => {
      const { controller, params } = setup()
      expect(controller.lastHighlight).toBe(INITIAL_LAST_HIGHLIGHT)

      controller.emitHighlight(undefined, -1, REASONS.none)

      expect(params.onItemHighlighted).not.toHaveBeenCalled()
    })

    it('reports a clear once after a highlight', () => {
      const { controller, params } = setup()
      controller.emitHighlight('a', 0, REASONS.keyboard)

      controller.emitHighlight(undefined, -1, REASONS.none)
      controller.emitHighlight(undefined, -1, REASONS.none)

      expect(params.onItemHighlighted).toHaveBeenCalledTimes(2)
      expect(params.onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: REASONS.none, index: -1 }),
      )
      expect(controller.lastHighlight).toBe(INITIAL_LAST_HIGHLIGHT)
    })
  })

  describe('setIndices', () => {
    it('writes only the indices it is given', () => {
      const { controller, store } = setup()
      store.state.activeIndex = 2

      controller.setIndices({ selectedIndex: 1 })

      expect(store.update).toHaveBeenCalledWith({ selectedIndex: 1 })
      expect(store.state.activeIndex).toBe(2)
      expect(store.state.selectedIndex).toBe(1)
    })

    it('does not report a highlight when only the selected index changes', () => {
      const { controller, params } = setup()

      controller.setIndices({ selectedIndex: 1 })

      expect(params.onItemHighlighted).not.toHaveBeenCalled()
    })

    it('reports the value at the new active index, with "none" as the default reason', () => {
      const { controller, params, store } = setup()

      controller.setIndices({ activeIndex: 2 })

      expect(store.state.activeIndex).toBe(2)
      expect(params.onItemHighlighted).toHaveBeenCalledWith(
        'c',
        expect.objectContaining({ reason: REASONS.none, index: 2 }),
      )
    })

    it('reports a clear when the active index becomes null', () => {
      const { controller, params } = setup()
      controller.setIndices({ activeIndex: 0, type: REASONS.keyboard })
      expect(params.onItemHighlighted).toHaveBeenLastCalledWith(
        'a',
        expect.objectContaining({ reason: REASONS.keyboard }),
      )

      controller.setIndices({ activeIndex: null, type: REASONS.pointer })

      expect(params.onItemHighlighted).toHaveBeenLastCalledWith(
        undefined,
        expect.objectContaining({ reason: REASONS.pointer, index: -1 }),
      )
    })

    it('schedules a render before the report only when an event sets the active index', () => {
      const calls: string[] = []
      const { controller } = setup({
        scheduleRender: () => calls.push('render'),
        onItemHighlighted: () => calls.push('report'),
      })

      controller.setIndices({ activeIndex: 0 })
      controller.setIndices({ selectedIndex: 0, event: new Event('keydown') })
      expect(calls).toEqual(['report'])

      controller.setIndices({ activeIndex: 1, event: new Event('keydown') })
      expect(calls).toEqual(['report', 'render', 'report'])
    })
  })

  describe('syncSelectedIndex', () => {
    it('indexes the selection in the filtered list while closed', () => {
      const { controller, store } = setup()

      controller.syncSelectedIndex(indexInput({ flatFilteredValues: ['x', 'b'] }))

      expect(store.state.selectedIndex).toBe(1)
    })

    it('indexes the selection in the registered values without items', () => {
      const { controller, store } = setup({ valuesRef: { current: ['c', 'b', 'a'] } })

      controller.syncSelectedIndex(indexInput({ hasItems: false, selectedValue: 'a' }))

      expect(store.state.selectedIndex).toBe(2)
    })

    it('anchors a multiple selection to the first selected item in list order', () => {
      const { controller, store } = setup()

      controller.syncSelectedIndex(
        indexInput({ selectionMode: 'multiple', multiple: true, selectedValue: ['c', 'b'] }),
      )

      expect(store.state.selectedIndex).toBe(1)
    })

    it('clears the pressed item while closed', () => {
      const pointerDownItemRef = { current: document.createElement('div') as Element | null }
      const { controller } = setup({ pointerDownItemRef })

      controller.syncSelectedIndex(indexInput({ selectionMode: 'none' }))

      expect(pointerDownItemRef.current).toBe(null)
    })

    it('does not touch the indices in selection mode none', () => {
      const { controller, store } = setup()

      controller.syncSelectedIndex(indexInput({ selectionMode: 'none' }))

      expect(store.update).not.toHaveBeenCalled()
    })

    it('does nothing while open, the pressed item included', () => {
      const pointerDownItemRef = { current: document.createElement('div') as Element | null }
      const { controller, store } = setup({ pointerDownItemRef })

      controller.syncSelectedIndex(indexInput({ open: true }))

      expect(store.update).not.toHaveBeenCalled()
      expect(pointerDownItemRef.current).not.toBe(null)
    })

    it('resyncs an open list when the frozen close query is released', () => {
      const { controller, store } = setup()
      controller.syncSelectedIndex(indexInput({ open: true, closeQuery: 'b' }))
      expect(store.update).not.toHaveBeenCalled()

      controller.syncSelectedIndex(
        indexInput({ open: true, closeQuery: null, flatFilteredValues: ['b', 'c'] }),
      )

      expect(store.state.selectedIndex).toBe(0)
    })

    it('does not resync an open list on a released query without items', () => {
      const { controller, store } = setup()
      controller.syncSelectedIndex(indexInput({ open: true, closeQuery: 'b', hasItems: false }))

      controller.syncSelectedIndex(indexInput({ open: true, closeQuery: null, hasItems: false }))

      expect(store.update).not.toHaveBeenCalled()
    })
  })

  describe('setInputValue', () => {
    it('calls onInputValueChange, sets the state and records whether it was a clear', () => {
      const { controller, params } = setupInputValue()
      const clear = createChangeEventDetails(REASONS.inputClear)

      controller.setInputValue('', clear)

      expect(params.onInputValueChange).toHaveBeenCalledWith('', clear)
      expect(params.setUncontrolledInputValue).toHaveBeenCalledWith('')
      expect(controller.hadInputClear).toBe(true)

      controller.setInputValue('a', createChangeEventDetails(REASONS.none))

      expect(params.setUncontrolledInputValue).toHaveBeenLastCalledWith('a')
      expect(controller.hadInputClear).toBe(false)
    })

    it('changes nothing when onInputValueChange cancels the change', () => {
      const { controller, params } = setupInputValue()
      controller.setInputValue('', createChangeEventDetails(REASONS.inputClear))
      expect(controller.hadInputClear).toBe(true)
      params.onInputValueChange = vi.fn(cancel)

      controller.setInputValue('a', typed('a'))

      expect(params.setUncontrolledInputValue).toHaveBeenCalledTimes(1)
      expect(controller.hadInputClear).toBe(true)
      expect(params.setQueryChangedAfterOpen).not.toHaveBeenCalled()
      expect(params.setPendingQueryHighlight).not.toHaveBeenCalled()
    })

    it('marks a typed query as changed and asks for its highlight', () => {
      const { controller, params } = setupInputValue()

      controller.setInputValue('a', typed('a'))

      expect(params.setQueryChangedAfterOpen).toHaveBeenCalledWith(true)
      expect(params.setPendingQueryHighlight).toHaveBeenCalledWith({ hasQuery: true })
    })

    it('asks for the highlight of an emptied query without marking it as changed', () => {
      const { controller, params } = setupInputValue()

      controller.setInputValue('  ', typed('  '))

      expect(params.setQueryChangedAfterOpen).not.toHaveBeenCalled()
      expect(params.setPendingQueryHighlight).toHaveBeenCalledWith({ hasQuery: false })
    })

    it('does not treat autofill as typing', () => {
      const { controller, params } = setupInputValue()

      controller.setInputValue('a', typed('a', 'insertReplacementText'))

      expect(params.setQueryChangedAfterOpen).not.toHaveBeenCalled()
      expect(params.setPendingQueryHighlight).not.toHaveBeenCalled()
      expect(params.setUncontrolledInputValue).toHaveBeenCalledWith('a')
    })

    it.each([
      { name: 'open', open: true, released: true },
      { name: 'closed', open: false, released: false },
    ])('releases a kept close query on typing only while $name', ({ open, released }) => {
      const { controller, params } = setupInputValue({ open, closeQuery: 'a' })

      controller.setInputValue('ab', typed('ab'))

      expect(vi.mocked(params.setCloseQuery!).mock.calls).toEqual(released ? [[null]] : [])
    })

    it.each([
      { name: 'open', open: true, inline: false, highlighted: true },
      { name: 'inline', open: false, inline: true, highlighted: true },
      { name: 'closed', open: false, inline: false, highlighted: false },
    ])(
      'highlights the first item on a typed query with autoHighlight when $name',
      ({ open, inline, highlighted }) => {
        const { controller, store } = setupInputValue({
          open,
          inline,
          autoHighlightMode: 'input-change',
        })

        controller.setInputValue('a', typed('a'))

        expect(store.state.activeIndex).toBe(highlighted ? 0 : null)
      },
    )

    it('keeps an active item on a typed query with autoHighlight', () => {
      const { controller, store } = setupInputValue({ autoHighlightMode: 'always' })
      store.state.activeIndex = 2

      controller.setInputValue('a', typed('a'))

      expect(store.state.activeIndex).toBe(2)
    })

    it.each([
      { name: 'inside', inputInsidePopup: true, restored: true },
      { name: 'outside', inputInsidePopup: false, restored: false },
    ])(
      'asks to restore the selection highlight after a clear with the input $name the popup',
      ({ inputInsidePopup, restored }) => {
        const { controller, params } = setupInputValue({}, inputInsidePopup)

        controller.setInputValue('', createChangeEventDetails(REASONS.inputClear))

        expect(vi.mocked(params.setPendingQueryHighlight!).mock.calls).toEqual(
          restored ? [[{ hasQuery: false, selection: true }]] : [],
        )
      },
    )

    it('is what the selection path writes the input with when no adapter setter is passed', () => {
      const { controller, params } = setupInputValue()

      controller.setSelectedValue('a', createChangeEventDetails(REASONS.itemPress))

      expect(params.onInputValueChange).toHaveBeenCalledWith('label:a', expect.anything())
      expect(params.setUncontrolledInputValue).toHaveBeenCalledWith('label:a')
    })
  })

  describe('handleInterruptedReopen', () => {
    it('releases the close query and clears the filter the interrupted close owned', () => {
      const { controller, params } = setupInputValue({
        inputInsidePopup: true,
        inputValue: 'ap ',
        closeQuery: 'ap',
        queryChangedAfterOpen: true,
      })

      controller.handleInterruptedReopen(false)

      expect(params.setCloseQuery).toHaveBeenCalledWith(null)
      expect(params.setQueryChangedAfterOpen).toHaveBeenCalledWith(false)
      expect(params.setUncontrolledInputValue).toHaveBeenCalledWith('')
      expect(vi.mocked(params.onInputValueChange!).mock.calls[0][1].reason).toBe(REASONS.inputClear)
    })

    it('keeps the query typing reopened with', () => {
      const { controller, params } = setupInputValue({
        inputInsidePopup: true,
        inputValue: 'ap',
        closeQuery: 'ap',
      })

      controller.handleInterruptedReopen(true)

      expect(params.setCloseQuery).toHaveBeenCalledWith(null)
      expect(params.setQueryChangedAfterOpen).not.toHaveBeenCalled()
      expect(params.setUncontrolledInputValue).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'outside the popup', inputInsidePopup: false, inline: false },
      { name: 'inline', inputInsidePopup: true, inline: true },
    ])('does not clear the filter with the input $name', ({ inputInsidePopup, inline }) => {
      const { controller, params } = setupInputValue({
        inputInsidePopup,
        inline,
        inputValue: 'ap',
        closeQuery: 'ap',
      })

      controller.handleInterruptedReopen(false)

      expect(params.setCloseQuery).toHaveBeenCalledWith(null)
      expect(params.setQueryChangedAfterOpen).not.toHaveBeenCalled()
      expect(params.setUncontrolledInputValue).not.toHaveBeenCalled()
    })

    it('resets the changed query flag when the input shows the selected label', () => {
      const { controller, params } = setupInputValue({
        inputValue: 'label:a',
        selectedLabel: 'label:a',
        inputMatchesSelectedValue: true,
        closeQuery: 'x',
      })

      controller.handleInterruptedReopen(false)

      expect(params.setQueryChangedAfterOpen).toHaveBeenCalledWith(false)
      expect(params.setUncontrolledInputValue).not.toHaveBeenCalled()
    })
  })

  describe('syncInputToSelectedLabel', () => {
    it('writes the selected label to an input that shows something else', () => {
      const { controller, params } = setupInputValue({ inputValue: 'x', selectedLabel: 'label:a' })

      controller.syncInputToSelectedLabel()

      expect(params.setUncontrolledInputValue).toHaveBeenCalledWith('label:a')
      expect(vi.mocked(params.onInputValueChange!).mock.calls[0][1].reason).toBe(REASONS.none)
    })

    it('does not write the label the input already shows', () => {
      const { controller, params } = setupInputValue({
        inputValue: 'label:a',
        selectedLabel: 'label:a',
      })

      controller.syncInputToSelectedLabel()

      expect(params.onInputValueChange).not.toHaveBeenCalled()
    })

    it('lets one write through until the sync is released', () => {
      const release = vi.fn()
      const { controller, params } = setupInputValue({
        inputValue: 'x',
        selectedLabel: 'label:a',
        scheduleSelectedLabelSyncRelease: release,
      })

      controller.syncInputToSelectedLabel()
      controller.syncInputToSelectedLabel()

      expect(params.onInputValueChange).toHaveBeenCalledTimes(1)
      expect(release).toHaveBeenCalledTimes(1)

      release.mock.calls[0][0]()
      controller.syncInputToSelectedLabel()

      expect(params.onInputValueChange).toHaveBeenCalledTimes(2)
    })

    it('releases the sync in a microtask by default', async () => {
      const { controller, params } = setupInputValue({ inputValue: 'x', selectedLabel: 'label:a' })

      controller.syncInputToSelectedLabel()
      controller.syncInputToSelectedLabel()
      expect(params.onInputValueChange).toHaveBeenCalledTimes(1)

      await Promise.resolve()
      controller.syncInputToSelectedLabel()

      expect(params.onInputValueChange).toHaveBeenCalledTimes(2)
    })
  })

  describe('syncInputAfterItemsOrLabelChange', () => {
    it('writes the selected label to a single-mode input outside the popup', () => {
      const { controller, params } = setupInputValue({ inputValue: 'x', selectedLabel: 'label:a' })

      controller.syncInputAfterItemsOrLabelChange()

      expect(params.setUncontrolledInputValue).toHaveBeenCalledWith('label:a')
    })

    it.each([
      { name: 'in multiple mode', overrides: { selectionMode: 'multiple' as const } },
      { name: 'with an input value prop', overrides: { hasInputValue: true } },
      { name: 'with the input inside the popup', overrides: { inputInsidePopup: true } },
      { name: 'after the query changed', overrides: { queryChangedAfterOpen: true } },
    ])('does not write the label $name', ({ overrides }) => {
      const { controller, params } = setupInputValue({
        inputValue: 'x',
        selectedLabel: 'label:a',
        ...overrides,
      })

      controller.syncInputAfterItemsOrLabelChange()

      expect(params.onInputValueChange).not.toHaveBeenCalled()
    })
  })

  describe('handleAutofill', () => {
    it('selects the item whose serialized value the autofill names, a microtask later', async () => {
      const { controller, params, hidden } = setupAutofill()
      controller.syncHiddenInput(hidden)

      autofill(hidden, 'B')

      expect(params.onSelectedValueChange).not.toHaveBeenCalled()
      await Promise.resolve()
      expect(params.onSelectedValueChange).toHaveBeenCalledTimes(1)
      const [value, details] = vi.mocked(params.onSelectedValueChange).mock.calls[0]
      expect(value).toBe('b')
      expect(details.reason).toBe(REASONS.none)
      expect(details.event.type).toBe('input')
    })

    it('falls back to the text an item rendered when no serialized value matches', async () => {
      const { controller, params, hidden } = setupAutofill({
        labelsRef: { current: ['Alpha', 'Beta', 'Gamma'] },
      })
      controller.syncHiddenInput(hidden)

      autofill(hidden, 'gamma')
      await Promise.resolve()

      expect(params.onSelectedValueChange).toHaveBeenCalledWith('c', expect.anything())
    })

    it('selects nothing when no value or rendered text matches', async () => {
      const { controller, params, hidden } = setupAutofill()
      controller.syncHiddenInput(hidden)

      autofill(hidden, 'zzz')
      await Promise.resolve()

      expect(params.onSelectedValueChange).not.toHaveBeenCalled()
    })

    it('writes the input value in none mode without mounting the list', async () => {
      const { controller, params, hidden } = setupAutofill({ selectionMode: 'none' })
      controller.syncHiddenInput(hidden)

      autofill(hidden, 'typed')
      await Promise.resolve()

      expect(params.onInputValueChange).toHaveBeenCalledWith(
        'typed',
        expect.objectContaining({ reason: REASONS.none }),
      )
      expect(params.setUncontrolledInputValue).toHaveBeenCalledWith('typed')
      expect(params.forceMount).not.toHaveBeenCalled()
    })

    it('ignores the autofill in multiple mode', async () => {
      const { controller, params, hidden } = setupAutofill({ selectionMode: 'multiple' })
      controller.syncHiddenInput(hidden)

      autofill(hidden, 'b')
      await Promise.resolve()

      expect(params.onSelectedValueChange).not.toHaveBeenCalled()
      expect(params.onInputValueChange).not.toHaveBeenCalled()
      expect(params.forceMount).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'disabled', overrides: { disabled: true }, prevent: false },
      { name: 'read-only', overrides: { readOnly: true }, prevent: false },
      { name: 'prevented by a consumer handler', overrides: {}, prevent: true },
    ])('ignores the autofill when $name', async ({ overrides, prevent }) => {
      const { controller, params, hidden } = setupAutofill(overrides)
      controller.syncHiddenInput(hidden)
      if (prevent) {
        hidden.addEventListener('input', (event) => event.preventDefault(), { capture: true })
      }

      autofill(hidden, 'b')
      await Promise.resolve()

      expect(params.forceMount).not.toHaveBeenCalled()
      expect(params.onSelectedValueChange).not.toHaveBeenCalled()
    })

    it('mounts the list in single mode, and mounts it for `items` only when no value matches', () => {
      const { controller, params, store, hidden } = setupAutofill({ hasItems: true })
      controller.syncHiddenInput(hidden)

      autofill(hidden, 'b')
      expect(params.forceMount).toHaveBeenCalledTimes(1)
      expect(store.state.forceMounted).toBe(false)

      autofill(hidden, 'Beta')
      expect(params.forceMount).toHaveBeenCalledTimes(2)
      expect(store.state.forceMounted).toBe(true)
    })

    it('puts the serialized value back into the hidden input when the restore runs', () => {
      const restores: Array<() => void> = []
      const { controller, hidden } = setupAutofill({
        serializedValue: 'a',
        scheduleHiddenInputRestore: (restore) => restores.push(restore),
      })
      controller.syncHiddenInput(hidden)

      autofill(hidden, 'zzz')

      expect(hidden.value).toBe('zzz')
      expect(restores).toHaveLength(1)
      restores[0]()
      expect(hidden.value).toBe('a')
    })

    it('stops listening when the hidden input changes or the controller is disposed', async () => {
      const { controller, params, hidden } = setupAutofill()
      const other = document.createElement('input')
      document.body.append(other)

      controller.syncHiddenInput(hidden)
      controller.syncHiddenInput(other)
      autofill(hidden, 'b')
      await Promise.resolve()
      expect(params.forceMount).not.toHaveBeenCalled()

      params.hiddenInputElement = () => other
      controller.dispose()
      autofill(other, 'b')
      await Promise.resolve()
      expect(params.forceMount).not.toHaveBeenCalled()
    })

    it('runs when the input listener the controller bound hears the autofill', () => {
      const { controller, params, hidden } = setupAutofill()

      autofill(hidden, 'b')
      expect(params.forceMount).not.toHaveBeenCalled()

      controller.syncHiddenInput(hidden)
      autofill(hidden, 'b')
      expect(params.forceMount).toHaveBeenCalledTimes(1)
    })
  })
})

/** A root on the controller's input value path: no adapter `setInputValue`. */
function setupInputValue(
  overrides: Partial<ComboboxRootParams> = {},
  storeInputInsidePopup = false,
): ReturnType<typeof setup> {
  const inputValueParams: ComboboxInputValueParams = {
    onInputValueChange: vi.fn(),
    setUncontrolledInputValue: vi.fn(),
    inputValue: '',
    open: true,
    inline: false,
    inputInsidePopup: false,
    autoHighlightMode: false,
    hasInputValue: false,
    closeQuery: null,
    setCloseQuery: vi.fn(),
    queryChangedAfterOpen: false,
    setQueryChangedAfterOpen: vi.fn(),
    setPendingQueryHighlight: vi.fn(),
    selectedLabel: '',
    inputMatchesSelectedValue: false,
  }
  return setup(
    { ...inputValueParams, setInputValue: undefined, ...overrides },
    { selectedValue: null, inputInsidePopup: storeInputInsidePopup },
  )
}

function typed(value: string, inputType = 'insertText') {
  return createChangeEventDetails(
    REASONS.inputChange,
    new InputEvent('input', { inputType, data: value }),
  )
}

/** A root that handles the hidden input's autofill. */
function setupAutofill(overrides: Partial<ComboboxRootParams> = {}) {
  const autofillParams: ComboboxAutofillParams = {
    disabled: false,
    readOnly: false,
    hasItems: false,
    itemToStringValue: undefined,
    itemToStringLabel: undefined,
    labelsRef: { current: ['Alpha', 'Beta', 'Gamma'] },
    forceMount: vi.fn(),
    serializedValue: '',
  }
  return setupInputValue({ ...autofillParams, ...overrides })
}

/** What a browser autofill does to the hidden input: writes it and dispatches `input`. */
function autofill(input: HTMLInputElement, value: string) {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
}

function props(changes: Partial<ComboboxValueProps>): () => ComboboxValueProps {
  return () => ({
    selectionMode: 'single',
    selectedValue: undefined,
    defaultSelectedValue: undefined,
    inputValue: undefined,
    defaultInputValue: undefined,
    ...changes,
  })
}

describe('createComboboxValueState', () => {
  const host: ReactiveHost = {
    untrack: (fn) => fn(),
    onCleanup() {},
    schedule() {},
    cell(initial) {
      let value = initial
      return {
        get: () => value,
        set(next) {
          value = next
        },
      }
    },
  }

  it('defaults the selected value to an empty array in multiple mode and null otherwise', () => {
    const multiple = createComboboxValueState(host, props({ selectionMode: 'multiple' }), String)
    const single = createComboboxValueState(host, props({}), String)
    expect(multiple.selectedValue.value).toEqual([])
    expect(single.selectedValue.value).toBe(null)
  })

  it("starts a single selection's input at the selected value's label, read once", () => {
    const state = createComboboxValueState(
      host,
      props({ defaultSelectedValue: 'apple' }),
      (value) => `Label ${value}`,
    )
    expect(state.inputValue.value).toBe('Label apple')
    state.selectedValue.set('banana')
    expect(state.initialInputValue).toBe('Label apple')
    expect(state.inputValue.value).toBe('Label apple')
  })

  it('starts the input at the default input value when one is given', () => {
    const state = createComboboxValueState(
      host,
      props({ defaultSelectedValue: 'apple', defaultInputValue: 'typed' }),
      String,
    )
    expect(state.inputValue.value).toBe('typed')
    state.inputValue.set('next')
    expect(state.inputValue.value).toBe('next')
  })

  it('returns the props while controlled', () => {
    const state = createComboboxValueState(
      host,
      props({ selectedValue: 'apple', inputValue: 'app' }),
      String,
    )
    state.selectedValue.set('banana')
    state.inputValue.set('ban')
    expect(state.selectedValue.value).toBe('apple')
    expect(state.inputValue.value).toBe('app')
  })
})
