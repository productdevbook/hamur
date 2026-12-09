import { describe, expect, it } from 'vitest'
import {
  INITIAL_LAST_HIGHLIGHT,
  claimComboboxSelectedIndex,
  createCollatorItemFilter,
  createExternalWindow,
  createItemCollection,
  createSingleSelectionCollatorFilter,
  filterComboboxItems,
  getBackspaceRemovalIndex,
  getChipKeyAction,
  getClearedSelection,
  getComboboxChipsRole,
  getComboboxFieldStringValue,
  getComboboxGroupRole,
  getComboboxItemAria,
  getComboboxItemId,
  getComboboxListAria,
  getComboboxPopupId,
  getComboboxReferenceProps,
  getEscapeClear,
  getIndexAfterChipRemoval,
  getInitialInputValue,
  getInputChipFocusIndex,
  hasComboboxValue,
  isClearVisible,
  isComboboxFilled,
  isComboboxItemSelected,
  isTypedInput,
  nextLastHighlight,
  resolveClearedQueryHighlight,
  resolveFilterQuery,
  resolveHighlightSync,
  resolveInputAfterUnmount,
  resolveTypedQueryHighlight,
  shouldClearHighlightForRemovedChip,
  shouldCommitItemMouseUp,
  shouldFillInputOnSelection,
} from '../src/combobox'
import { defaultItemEquality } from '../src/item-equality'

// A plain case-insensitive substring match stands in for the collator filter.
const collator = {
  contains: (item: any, query: string, toString?: (item: any) => string) =>
    (toString ? toString(item) : String(item)).toLowerCase().includes(query.toLowerCase()),
}

describe('combobox filter', () => {
  const filter = createCollatorItemFilter(collator)

  it('never matches a nullish item', () => {
    expect(filter(null, 'a')).toBe(false)
    expect(filter(undefined, '')).toBe(false)
    expect(filter('apple', 'app')).toBe(true)
  })

  it('shows every item for a query that is the selected label of a single list', () => {
    const single = createSingleSelectionCollatorFilter(collator, undefined, 'Apple')
    expect(single('Banana', 'apple')).toBe(true)
    expect(single('Banana', 'app')).toBe(false)
    expect(single('Banana', '')).toBe(true)
    expect(single(null, 'apple')).toBe(false)
  })

  it('names the popup after the root', () => {
    expect(getComboboxPopupId('abc')).toBe('abc-popup')
    expect(getComboboxPopupId(null)).toBeUndefined()
  })

  it('bypasses filtering when a single selection is what the input shows', () => {
    const base = {
      single: true,
      queryChangedAfterOpen: false,
      query: 'apple',
      selectedLabelString: 'Apple',
      collatorFilter: collator,
      filterQueryProp: undefined,
    }
    expect(resolveFilterQuery(base)).toEqual({ shouldBypassFiltering: true, filterQuery: '' })
    // The person typed after the popup opened.
    expect(resolveFilterQuery({ ...base, queryChangedAfterOpen: true })).toEqual({
      shouldBypassFiltering: false,
      filterQuery: 'apple',
    })
    // A longer label that contains the query is not the selected label.
    expect(
      resolveFilterQuery({ ...base, selectedLabelString: 'Apple pie' }).shouldBypassFiltering,
    ).toBe(false)
    // A longer query is not the selected label.
    expect(resolveFilterQuery({ ...base, query: 'apples' }).shouldBypassFiltering).toBe(false)
    expect(resolveFilterQuery({ ...base, single: false }).shouldBypassFiltering).toBe(false)
    expect(resolveFilterQuery({ ...base, query: '' }).shouldBypassFiltering).toBe(false)
    expect(
      resolveFilterQuery({ ...base, single: false, filterQueryProp: 'pear' }).filterQuery,
    ).toBe('pear')
  })

  const empty: string[] = []
  const flat = ['apple', 'apricot', 'banana', 'blueberry']
  const run = (query: string, limit = -1) =>
    filterComboboxItems<string>({
      items: flat,
      flatItems: flat,
      isGrouped: false,
      filterQuery: query,
      limit,
      filter,
      filterItemToString: undefined,
      empty,
    })

  it('filters a flat list and limits it', () => {
    expect(run('ap')).toEqual(['apple', 'apricot'])
    expect(run('')).toBe(flat)
    expect(run('', 2)).toEqual(['apple', 'apricot'])
    expect(run('b', 1)).toEqual(['banana'])
    expect(run('zzz')).toEqual([])
  })

  it('returns the shared empty result without items', () => {
    expect(
      filterComboboxItems<string>({
        items: undefined,
        flatItems: [],
        isGrouped: false,
        filterQuery: 'a',
        limit: -1,
        filter,
        filterItemToString: undefined,
        empty,
      }),
    ).toBe(empty)
  })

  it('keeps the groups with matches, in order, and counts the limit across groups', () => {
    const groups = [
      { label: 'A', items: ['apple', 'apricot'] },
      { label: 'B', items: ['banana'] },
      { label: 'C', items: ['cherry'] },
    ]
    const grouped = (query: string, limit = -1) =>
      filterComboboxItems<string>({
        items: groups as never,
        flatItems: [],
        isGrouped: true,
        filterQuery: query,
        limit,
        filter,
        filterItemToString: undefined,
        empty,
      })

    expect(grouped('an')).toEqual([{ label: 'B', items: ['banana'] }])
    expect(grouped('')).toEqual(groups)
    expect(grouped('', 3)).toEqual([
      { label: 'A', items: ['apple', 'apricot'] },
      { label: 'B', items: ['banana'] },
    ])
    expect(grouped('', 1)).toEqual([{ label: 'A', items: ['apple'] }])
    expect(grouped('p', 1)).toEqual([{ label: 'A', items: ['apple'] }])
  })
})

describe('combobox input value', () => {
  it('starts from the given value, else the selected label of a single list', () => {
    expect(
      getInitialInputValue({
        hasInputValue: true,
        defaultInputValue: undefined,
        single: true,
        selectedLabel: 'Apple',
      }),
    ).toBe('')
    expect(
      getInitialInputValue({
        hasInputValue: true,
        defaultInputValue: 'x',
        single: true,
        selectedLabel: 'Apple',
      }),
    ).toBe('x')
    expect(
      getInitialInputValue({
        hasInputValue: false,
        defaultInputValue: undefined,
        single: true,
        selectedLabel: 'Apple',
      }),
    ).toBe('Apple')
    expect(
      getInitialInputValue({
        hasInputValue: false,
        defaultInputValue: undefined,
        single: false,
        selectedLabel: 'Apple',
      }),
    ).toBe('')
  })

  it.each([
    { name: 'typing', type: 'input', inputType: 'insertText', expected: true },
    { name: 'a composition commit', type: 'compositionend', inputType: undefined, expected: true },
    { name: 'autofill without a type', type: 'input', inputType: undefined, expected: false },
    { name: 'an empty type', type: 'input', inputType: '', expected: false },
    { name: 'a replacement', type: 'input', inputType: 'insertReplacementText', expected: false },
  ])('tells $name as typed input: $expected', ({ type, inputType, expected }) => {
    expect(isTypedInput(type, inputType)).toBe(expected)
  })

  it('fills the input after a selection of a list without selection or a single list outside', () => {
    const base = {
      selectionMode: 'none' as const,
      hasPopup: true,
      fillInputOnItemPress: true,
      inputInsidePopup: false,
    }
    expect(shouldFillInputOnSelection(base)).toBe(true)
    expect(shouldFillInputOnSelection({ ...base, hasPopup: false })).toBe(false)
    expect(shouldFillInputOnSelection({ ...base, fillInputOnItemPress: false })).toBe(false)
    expect(shouldFillInputOnSelection({ ...base, selectionMode: 'single' })).toBe(true)
    expect(
      shouldFillInputOnSelection({ ...base, selectionMode: 'single', inputInsidePopup: true }),
    ).toBe(false)
    expect(shouldFillInputOnSelection({ ...base, selectionMode: 'multiple' })).toBe(false)
  })

  it('reads the Field value and the filled state from the input without a selection', () => {
    const stringify = (value: unknown) => `<${String(value)}>`
    expect(getComboboxFieldStringValue('none', 'typed', 'ignored', stringify)).toBe('typed')
    expect(getComboboxFieldStringValue('multiple', 'x', ['a', 'b'], stringify)).toEqual([
      '<a>',
      '<b>',
    ])
    expect(getComboboxFieldStringValue('single', 'x', 'a', stringify)).toBe('<a>')
    expect(isComboboxFilled('none', 'x', null)).toBe(true)
    expect(isComboboxFilled('none', '', 'a')).toBe(false)
    expect(isComboboxFilled('multiple', '', [])).toBe(false)
    expect(isComboboxFilled('multiple', '', ['a'])).toBe(true)
    expect(isComboboxFilled('single', '', 0)).toBe(true)
    expect(isComboboxFilled('single', '', null)).toBe(false)
  })

  it('shows Clear for the input, the value or the chips by mode', () => {
    expect(isClearVisible('none', 'x', null, false)).toBe(true)
    expect(isClearVisible('none', '', 'a', true)).toBe(false)
    expect(isClearVisible('single', '', 'a', false)).toBe(true)
    expect(isClearVisible('single', 'x', null, true)).toBe(false)
    expect(isClearVisible('multiple', '', [], false)).toBe(false)
    expect(isClearVisible('multiple', '', ['a'], true)).toBe(true)
    expect(getClearedSelection(['a'])).toEqual([])
    expect(getClearedSelection('a')).toBeNull()
  })
})

describe('combobox selection', () => {
  it('has a value unless it is null or an empty list', () => {
    expect(hasComboboxValue(null, 'single')).toBe(false)
    expect(hasComboboxValue('', 'single')).toBe(true)
    expect(hasComboboxValue([], 'multiple')).toBe(false)
    expect(hasComboboxValue(['a'], 'multiple')).toBe(true)
    expect(hasComboboxValue([], 'single')).toBe(true)
  })

  it('selects by the list when the value is one', () => {
    expect(isComboboxItemSelected(['a', 'b'], 'b', defaultItemEquality)).toBe(true)
    expect(isComboboxItemSelected(['a'], 'b', defaultItemEquality)).toBe(false)
    expect(isComboboxItemSelected('a', 'a', defaultItemEquality)).toBe(true)
    expect(isComboboxItemSelected(null, null, defaultItemEquality)).toBe(true)
  })

  it('lets a registering item claim the selected index', () => {
    const base = {
      values: ['a', 'b', 'c'],
      comparer: defaultItemEquality,
      selectionMode: 'single' as const,
    }
    expect(
      claimComboboxSelectedIndex({
        ...base,
        index: 1,
        itemValue: 'b',
        selectedValue: 'b',
        currentIndex: null,
      }),
    ).toBe(1)
    expect(
      claimComboboxSelectedIndex({
        ...base,
        index: 0,
        itemValue: 'a',
        selectedValue: 'b',
        currentIndex: 1,
      }),
    ).toBe(1)
    expect(
      claimComboboxSelectedIndex({
        ...base,
        selectionMode: 'multiple',
        index: 2,
        itemValue: 'c',
        selectedValue: ['b', 'c'],
        currentIndex: 1,
      }),
    ).toBe(1)
  })

  it('clears the highlight of a removed chip only when it was the highlighted item', () => {
    const base = { values: ['a', 'b', 'c'], comparer: defaultItemEquality }
    expect(shouldClearHighlightForRemovedChip({ ...base, activeIndex: 1, removedItem: 'b' })).toBe(
      true,
    )
    expect(shouldClearHighlightForRemovedChip({ ...base, activeIndex: 0, removedItem: 'b' })).toBe(
      false,
    )
    // A removed item that is filtered out cannot be the highlighted one.
    expect(shouldClearHighlightForRemovedChip({ ...base, activeIndex: 0, removedItem: 'z' })).toBe(
      false,
    )
    expect(
      shouldClearHighlightForRemovedChip({ ...base, activeIndex: null, removedItem: 'a' }),
    ).toBe(false)
  })

  it('commits a mouseup on an item only for a drag that started elsewhere', () => {
    const base = {
      disabled: false,
      readOnly: false,
      button: 0,
      pointerStartedOnItem: false,
      highlighted: true,
    }
    expect(shouldCommitItemMouseUp(base)).toBe(true)
    expect(shouldCommitItemMouseUp({ ...base, pointerStartedOnItem: true })).toBe(false)
    expect(shouldCommitItemMouseUp({ ...base, highlighted: false })).toBe(false)
    expect(shouldCommitItemMouseUp({ ...base, button: 2 })).toBe(false)
    expect(shouldCommitItemMouseUp({ ...base, disabled: true })).toBe(false)
    expect(shouldCommitItemMouseUp({ ...base, readOnly: true })).toBe(false)
  })
})

describe('combobox highlight', () => {
  const base = {
    candidateItems: ['a', 'b', 'c'],
    autoHighlightMode: false as const,
    lastHighlight: INITIAL_LAST_HIGHLIGHT,
    comparer: defaultItemEquality,
  }

  it('reports a new highlight once and keeps quiet about the same one', () => {
    const first = resolveHighlightSync({ ...base, activeIndex: 1 })
    expect(first).toEqual({ kind: 'report-item', value: 'b', index: 1 })
    expect(
      resolveHighlightSync({ ...base, activeIndex: 1, lastHighlight: { value: 'b', index: 1 } }),
    ).toEqual({ kind: 'none' })
    // The same index now holds another item (the list was filtered).
    expect(
      resolveHighlightSync({ ...base, activeIndex: 1, lastHighlight: { value: 'x', index: 1 } }),
    ).toEqual({ kind: 'report-item', value: 'b', index: 1 })
    // The same item moved to another index.
    expect(
      resolveHighlightSync({ ...base, activeIndex: 2, lastHighlight: { value: 'c', index: 1 } }),
    ).toEqual({ kind: 'report-item', value: 'c', index: 2 })
  })

  it('drops a highlight past the end of the list and highlights the first item on request', () => {
    expect(resolveHighlightSync({ ...base, activeIndex: 3 })).toEqual({
      kind: 'report-none',
      clearActive: true,
    })
    expect(resolveHighlightSync({ ...base, activeIndex: null })).toEqual({
      kind: 'report-none',
      clearActive: false,
    })
    expect(
      resolveHighlightSync({ ...base, activeIndex: null, autoHighlightMode: 'always' }),
    ).toEqual({ kind: 'highlight-first' })
    expect(
      resolveHighlightSync({
        ...base,
        candidateItems: [],
        activeIndex: null,
        autoHighlightMode: 'always',
      }),
    ).toEqual({ kind: 'report-none', clearActive: false })
  })

  it('does not report a cleared highlight twice', () => {
    expect(nextLastHighlight(INITIAL_LAST_HIGHLIGHT, -1, undefined)).toEqual({
      last: INITIAL_LAST_HIGHLIGHT,
      report: false,
    })
    const reported = nextLastHighlight(INITIAL_LAST_HIGHLIGHT, 2, 'c')
    expect(reported).toEqual({ last: { value: 'c', index: 2 }, report: true })
    expect(nextLastHighlight(reported.last, -1, undefined)).toEqual({
      last: INITIAL_LAST_HIGHLIGHT,
      report: true,
    })
  })

  it('resolves a typed query highlight by what the list can do now', () => {
    const base = {
      autoHighlightMode: 'input-change' as const,
      inputValue: 'ap',
      inline: false,
      inputFocused: true,
      listIsNavigable: true,
      firstItemRegistered: true,
      itemsAreDerived: true,
    }
    expect(resolveTypedQueryHighlight(base)).toBe('apply')
    expect(resolveTypedQueryHighlight({ ...base, autoHighlightMode: false })).toBe('discard')
    expect(resolveTypedQueryHighlight({ ...base, inputValue: '  ' })).toBe('discard')
    expect(resolveTypedQueryHighlight({ ...base, listIsNavigable: false })).toBe('wait')
    expect(resolveTypedQueryHighlight({ ...base, firstItemRegistered: false })).toBe('wait')
    // Individually rendered items resolve at once.
    expect(
      resolveTypedQueryHighlight({ ...base, firstItemRegistered: false, itemsAreDerived: false }),
    ).toBe('apply')
    // An inline list does not restore a highlight once focus left the input...
    expect(resolveTypedQueryHighlight({ ...base, inline: true, inputFocused: false })).toBe(
      'discard',
    )
    // ...unless it always highlights.
    expect(
      resolveTypedQueryHighlight({
        ...base,
        inline: true,
        inputFocused: false,
        autoHighlightMode: 'always',
      }),
    ).toBe('apply')
  })

  it('returns the highlight to the selection once the query is cleared', () => {
    const base = {
      selectedValue: 'b',
      selectionMode: 'single' as const,
      registry: ['a', 'b', 'c'],
      toggledValue: undefined,
      comparer: defaultItemEquality,
      clearedBySelection: false,
      autoHighlightMode: false as const,
    }
    expect(resolveClearedQueryHighlight(base)).toBe(1)
    // A selection that is not in the list drops the highlight.
    expect(resolveClearedQueryHighlight({ ...base, selectedValue: 'z' })).toBeNull()
    // The item a selection just toggled stays highlighted.
    expect(
      resolveClearedQueryHighlight({
        ...base,
        selectionMode: 'multiple',
        selectedValue: ['a', 'c'],
        toggledValue: 'c',
      }),
    ).toBe(2)
    expect(
      resolveClearedQueryHighlight({
        ...base,
        selectionMode: 'multiple',
        selectedValue: ['b', 'c'],
        toggledValue: undefined,
      }),
    ).toBe(1)
    expect(
      resolveClearedQueryHighlight({ ...base, selectionMode: 'none', selectedValue: null }),
    ).toBeUndefined()
    expect(
      resolveClearedQueryHighlight({
        ...base,
        selectionMode: 'none',
        selectedValue: null,
        clearedBySelection: true,
      }),
    ).toBeNull()
    expect(
      resolveClearedQueryHighlight({
        ...base,
        selectionMode: 'none',
        selectedValue: null,
        autoHighlightMode: 'always',
      }),
    ).toBe(0)
    expect(
      resolveClearedQueryHighlight({ ...base, selectionMode: 'multiple', selectedValue: [] }),
    ).toBeUndefined()
  })
})

describe('combobox close', () => {
  const base = {
    multiple: false,
    single: false,
    inputInsidePopup: false,
    domInputValue: 'typed' as string | null,
    hadInputClear: false,
    selectedLabel: '',
  }

  it('clears a typed filter that selected nothing in multiple mode', () => {
    const multiple = { ...base, multiple: true }
    expect(resolveInputAfterUnmount(multiple)).toEqual([
      { clear: true, value: '', reason: 'input-clear' },
    ])
    expect(resolveInputAfterUnmount({ ...multiple, hadInputClear: true })).toEqual([])
    expect(resolveInputAfterUnmount({ ...multiple, domInputValue: '' })).toEqual([])
    expect(resolveInputAfterUnmount({ ...multiple, domInputValue: null })).toEqual([])
  })

  it('blanks the input of a single list inside the popup and syncs one outside', () => {
    const single = { ...base, single: true }
    expect(resolveInputAfterUnmount({ ...single, inputInsidePopup: true })).toEqual([
      { clear: true, value: '', reason: 'input-clear' },
    ])
    expect(
      resolveInputAfterUnmount({ ...single, inputInsidePopup: true, domInputValue: '' }),
    ).toEqual([])
    expect(resolveInputAfterUnmount({ ...single, selectedLabel: 'Apple' })).toEqual([
      { clear: true, value: 'Apple', reason: 'none' },
    ])
    // No selection: the typed filter is cleared.
    expect(resolveInputAfterUnmount(single)).toEqual([
      { clear: true, value: '', reason: 'input-clear' },
    ])
    expect(
      resolveInputAfterUnmount({ ...single, domInputValue: 'Apple', selectedLabel: 'Apple' }),
    ).toEqual([])
    expect(resolveInputAfterUnmount(base)).toEqual([])
  })

  it('clears the value on Escape only when there is one', () => {
    expect(getEscapeClear('single', null)).toEqual({ isClear: true, value: null })
    expect(getEscapeClear('single', 'a')).toEqual({ isClear: false, value: null })
    expect(getEscapeClear('multiple', [])).toEqual({ isClear: true, value: [] })
    expect(getEscapeClear('multiple', ['a'])).toEqual({ isClear: false, value: [] })
    expect(getEscapeClear('none', null)).toEqual({ isClear: true, value: null })
  })
})

describe('combobox chips', () => {
  const key = (name: string, extra = {}) => ({
    key: name,
    index: 1,
    chipCount: 3,
    selectedCount: 3,
    direction: 'ltr' as const,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...extra,
  })

  it('moves between chips and hands over to the input at the ends', () => {
    expect(getChipKeyAction(key('ArrowLeft'))).toEqual({
      kind: 'focus',
      nextIndex: 0,
      preventDefault: true,
    })
    expect(getChipKeyAction(key('ArrowLeft', { index: 0 }))).toEqual({
      kind: 'focus',
      nextIndex: undefined,
      preventDefault: true,
    })
    expect(getChipKeyAction(key('ArrowRight'))).toEqual({
      kind: 'focus',
      nextIndex: 2,
      preventDefault: true,
    })
    expect(getChipKeyAction(key('ArrowRight', { index: 2 }))).toEqual({
      kind: 'focus',
      nextIndex: undefined,
      preventDefault: true,
    })
  })

  it('swaps the arrows in a right-to-left page', () => {
    expect(getChipKeyAction(key('ArrowRight', { direction: 'rtl' }))).toEqual({
      kind: 'focus',
      nextIndex: 0,
      preventDefault: true,
    })
    expect(getChipKeyAction(key('ArrowLeft', { direction: 'rtl' }))).toEqual({
      kind: 'focus',
      nextIndex: 2,
      preventDefault: true,
    })
  })

  it('removes a chip and focuses the one before, or after the last', () => {
    expect(getChipKeyAction(key('Backspace'))).toEqual({ kind: 'remove', nextIndex: 1 })
    expect(getChipKeyAction(key('Delete', { index: 2 }))).toEqual({ kind: 'remove', nextIndex: 1 })
    expect(getChipKeyAction(key('Delete', { index: 0, selectedCount: 1 }))).toEqual({
      kind: 'remove',
      nextIndex: undefined,
    })
    expect(getIndexAfterChipRemoval(0, 3)).toBe(0)
    expect(getIndexAfterChipRemoval(2, 3)).toBe(1)
    expect(getIndexAfterChipRemoval(0, 1)).toBeUndefined()
  })

  it('opens on a vertical arrow and returns to the input for printable keys', () => {
    expect(getChipKeyAction(key('ArrowDown'))).toEqual({ kind: 'open', nextIndex: undefined })
    expect(getChipKeyAction(key('a'))).toEqual({
      kind: 'focus',
      nextIndex: undefined,
      preventDefault: false,
    })
    expect(getChipKeyAction(key('Enter'))).toEqual({
      kind: 'focus',
      nextIndex: undefined,
      preventDefault: false,
    })
    // A shortcut or an unrelated key stays on the chip.
    expect(getChipKeyAction(key('a', { ctrlKey: true }))).toEqual({
      kind: 'focus',
      nextIndex: 1,
      preventDefault: false,
    })
    expect(getChipKeyAction(key('Tab'))).toEqual({
      kind: 'focus',
      nextIndex: 1,
      preventDefault: false,
    })
  })

  it('hands the last chip focus from an empty caret', () => {
    const base = {
      key: 'ArrowLeft',
      direction: 'ltr' as const,
      selectionStart: 0,
      selectedCount: 2,
      renderedChipsCount: 2,
    }
    expect(getInputChipFocusIndex(base)).toEqual({ handled: true, nextIndex: 1 })
    expect(getInputChipFocusIndex({ ...base, selectionStart: 3 })).toEqual({
      handled: false,
      nextIndex: undefined,
    })
    expect(getInputChipFocusIndex({ ...base, selectedCount: 0 }).handled).toBe(false)
    expect(getInputChipFocusIndex({ ...base, key: 'ArrowRight' }).handled).toBe(false)
    expect(getInputChipFocusIndex({ ...base, renderedChipsCount: 0 })).toEqual({
      handled: true,
      nextIndex: undefined,
    })
    expect(getBackspaceRemovalIndex(2, 5)).toBe(1)
    expect(getBackspaceRemovalIndex(0, 5)).toBe(4)
  })
})

describe('combobox aria', () => {
  const base = {
    inputTagName: 'INPUT' as string | undefined,
    expanded: true,
    grid: false,
    listId: 'list',
    readOnly: false,
    autoComplete: 'list',
  }

  it('describes an input as a combobox with the list it controls', () => {
    expect(getComboboxReferenceProps(base)).toEqual({
      autoComplete: 'off',
      spellCheck: 'false',
      autoCorrect: 'off',
      autoCapitalize: 'none',
      role: 'combobox',
      'aria-expanded': 'true',
      'aria-haspopup': 'listbox',
      'aria-controls': 'list',
      'aria-autocomplete': 'list',
    })
    expect(getComboboxReferenceProps({ ...base, expanded: false })).toMatchObject({
      'aria-expanded': 'false',
      'aria-controls': undefined,
    })
    expect(getComboboxReferenceProps({ ...base, grid: true })['aria-haspopup']).toBe('grid')
    expect(getComboboxReferenceProps({ ...base, readOnly: true })['aria-autocomplete']).toBe('none')
  })

  it('assumes an input before it is known, and gives a non-input a role only while expanded', () => {
    expect(getComboboxReferenceProps({ ...base, inputTagName: undefined }).role).toBe('combobox')
    expect(getComboboxReferenceProps({ ...base, inputTagName: 'DIV' })).toMatchObject({
      role: 'combobox',
    })
    expect(getComboboxReferenceProps({ ...base, inputTagName: 'DIV' }).autoComplete).toBeUndefined()
    expect(getComboboxReferenceProps({ ...base, inputTagName: 'DIV', expanded: false })).toEqual({})
  })
})

describe('combobox item collection', () => {
  const data = [
    { id: 1, name: 'One' },
    { id: 2, name: 'Two' },
    { id: 1, name: 'Duplicate' },
  ]

  it('resolves labels lazily, first duplicate wins, and reports the duplicates', () => {
    const duplicates: number[] = []
    let valueCalls = 0
    const collection = createItemCollection(data, {
      getValue: (item) => {
        valueCalls += 1
        return item.id
      },
      getLabel: (item) => item.name,
      onDuplicateValue: (value) => duplicates.push(value),
    })

    // Nothing is derived at creation.
    expect(valueCalls).toBe(0)
    expect(collection.label(1, defaultItemEquality)).toBe('One')
    expect(duplicates).toEqual([1])
    expect(collection.label(2, defaultItemEquality)).toBe('Two')
    expect(collection.hasValue(2, defaultItemEquality)).toBe(true)
    expect(collection.hasValue(3, defaultItemEquality)).toBe(false)
    expect(collection.value(data[1])).toBe(2)
    expect(collection.itemLabel(data[1])).toBe('Two')
  })

  it('labels a value outside the data by the fallback', () => {
    const collection = createItemCollection(data, {
      getValue: (item) => item.id,
      getLabel: (item) => item.name,
    })
    expect(collection.label(9, defaultItemEquality)).toBe('9')
    expect(collection.label(9, defaultItemEquality, (value) => `fallback ${value}`)).toBe(
      'fallback 9',
    )
  })

  it('keeps data that has not loaded as no data, and reads groups', () => {
    const unloaded = createItemCollection<{ id: number }, number>(undefined, {
      getValue: (item) => item.id,
      getLabel: (item) => String(item.id),
    })
    expect(unloaded.data).toBeUndefined()
    expect(unloaded.hasValue(1, defaultItemEquality)).toBe(false)

    const grouped = createItemCollection<{ id: number }, number>([{ items: [{ id: 5 }] }], {
      getValue: (item) => item.id,
      getLabel: (item) => `#${item.id}`,
    })
    expect(grouped.label(5, defaultItemEquality)).toBe('#5')
  })

  it('finds a value by a custom comparer', () => {
    const collection = createItemCollection(['a', 'b'], {
      getValue: (item) => item,
      getLabel: (item) => item.toUpperCase(),
    })
    const caseInsensitive = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
    expect(collection.label('B', caseInsensitive)).toBe('B')
    expect(collection.hasValue('B', caseInsensitive)).toBe(true)
    expect(collection.hasValue('B', defaultItemEquality)).toBe(false)
  })

  it('projects externally filtered items to values with a way back to the item', () => {
    const window = createExternalWindow(
      [
        { id: 7, name: 'Seven' },
        { id: 8, name: 'Eight' },
        { id: 7, name: 'Again' },
      ],
      (item) => item.id,
    )
    expect(window.values).toEqual([7, 8, 7])
    expect(window.findItem(7, defaultItemEquality)?.name).toBe('Seven')
    expect(window.findItem(9, defaultItemEquality)).toBeUndefined()
  })
})

describe('combobox parts aria', () => {
  it('numbers an item after the root once it has registered', () => {
    expect(getComboboxItemId('root', 3, true)).toBe('root-3')
    expect(getComboboxItemId('root', -1, false)).toBeUndefined()
    expect(getComboboxItemId(undefined, 3, true)).toBeUndefined()
  })

  it('makes an item an option, or a cell in a row, selected only when it can be', () => {
    expect(getComboboxItemAria({ isRow: false, selectionMode: 'single', selected: true })).toEqual({
      role: 'option',
      'aria-selected': true,
    })
    expect(
      getComboboxItemAria({ isRow: true, selectionMode: 'multiple', selected: false }),
    ).toEqual({
      role: 'gridcell',
      'aria-selected': false,
    })
    expect(getComboboxItemAria({ isRow: false, selectionMode: 'none', selected: true })).toEqual({
      role: 'option',
      'aria-selected': undefined,
    })
  })

  it('describes the list, leaving readonly to the combobox on a grid', () => {
    expect(getComboboxListAria({ grid: false, multiple: true, readOnly: true })).toEqual({
      role: 'listbox',
      'aria-multiselectable': 'true',
      'aria-readonly': true,
    })
    expect(getComboboxListAria({ grid: true, multiple: false, readOnly: true })).toEqual({
      role: 'grid',
      'aria-multiselectable': undefined,
      'aria-readonly': undefined,
    })
  })

  it('uses a rowgroup in a grid and a toolbar for chips that exist', () => {
    expect(getComboboxGroupRole(true)).toBe('rowgroup')
    expect(getComboboxGroupRole(false)).toBe('group')
    expect(getComboboxChipsRole(true)).toBe('toolbar')
    expect(getComboboxChipsRole(false)).toBeUndefined()
  })
})
