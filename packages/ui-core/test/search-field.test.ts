import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_SEARCH_FIELD_LABELS,
  createSearchFieldChangeDetails,
  createSearchFieldSearchDetails,
  getSearchFieldClearProps,
  getSearchFieldClearState,
  getSearchFieldIconState,
  getSearchFieldInputProps,
  getSearchFieldKeyAction,
  getSearchFieldLabels,
  getSearchFieldRootState,
  isSearchFieldClearVisible,
} from '../src/search-field'
import type { SearchFieldClearPropsOptions, SearchFieldKeyActionOptions } from '../src/search-field'

function clearProps(options: Partial<SearchFieldClearPropsOptions> = {}) {
  const onClear = vi.fn()
  const props = getSearchFieldClearProps({
    label: DEFAULT_SEARCH_FIELD_LABELS.clear,
    controlsId: 'input-1',
    disabled: false,
    readOnly: false,
    visible: true,
    hideUntilHydrated: false,
    onClear,
    ...options,
  })
  return { props, onClear }
}

function keyAction(options: Partial<SearchFieldKeyActionOptions>) {
  return getSearchFieldKeyAction({
    key: 'Escape',
    composing: false,
    value: 'shoes',
    readOnly: false,
    disabled: false,
    hasOnSearch: false,
    ...options,
  })
}

describe('the Input defaults', () => {
  it('holds the decided defaults', () => {
    expect(getSearchFieldInputProps({})).toEqual({
      type: 'text',
      role: 'searchbox',
      inputMode: 'search',
      enterKeyHint: 'search',
      autoComplete: 'off',
      autoCapitalize: 'off',
      autoCorrect: 'off',
      spellCheck: false,
    })
  })
})

describe('getSearchFieldLabels', () => {
  it('defaults to English', () => {
    expect(getSearchFieldLabels(undefined)).toEqual({ clear: 'Clear search' })
  })

  it('applies an override and ignores an undefined one', () => {
    expect(getSearchFieldLabels({ clear: 'Effacer' })).toEqual({ clear: 'Effacer' })
    expect(getSearchFieldLabels({ clear: undefined })).toEqual({ clear: 'Clear search' })
  })
})

describe('getSearchFieldInputProps', () => {
  it('is a text input with role searchbox and the search keyboard by default', () => {
    expect(getSearchFieldInputProps({})).toEqual({
      type: 'text',
      role: 'searchbox',
      inputMode: 'search',
      enterKeyHint: 'search',
      autoComplete: 'off',
      autoCapitalize: 'off',
      autoCorrect: 'off',
      spellCheck: false,
    })
  })

  it('writes no role for type search', () => {
    const props = getSearchFieldInputProps({ type: 'search' })
    expect(props.type).toBe('search')
    expect(props.role).toBeUndefined()
  })

  it("takes the application's values over the defaults", () => {
    expect(
      getSearchFieldInputProps({
        inputMode: 'text',
        enterKeyHint: 'done',
        autoComplete: 'on',
        autoCapitalize: 'sentences',
        autoCorrect: 'on',
        spellCheck: true,
      }),
    ).toMatchObject({
      inputMode: 'text',
      enterKeyHint: 'done',
      autoComplete: 'on',
      autoCapitalize: 'sentences',
      autoCorrect: 'on',
      spellCheck: true,
    })
  })
})

describe('getSearchFieldKeyAction', () => {
  it('clears a filled field on Escape', () => {
    expect(keyAction({})).toBe('clear')
  })

  it('leaves Escape on an empty field', () => {
    expect(keyAction({ value: '' })).toBe('none')
  })

  it('searches on Enter only when onSearch is given, also with an empty value', () => {
    expect(keyAction({ key: 'Enter', hasOnSearch: true })).toBe('search')
    expect(keyAction({ key: 'Enter', hasOnSearch: true, value: '' })).toBe('search')
    expect(keyAction({ key: 'Enter', hasOnSearch: false })).toBe('none')
  })

  it.each([
    { name: 'composing', options: { composing: true } },
    { name: 'read-only', options: { readOnly: true } },
    { name: 'disabled', options: { disabled: true } },
  ])('handles neither Escape nor Enter while $name', ({ options }) => {
    expect(keyAction({ ...options })).toBe('none')
    expect(keyAction({ ...options, key: 'Enter', hasOnSearch: true })).toBe('none')
  })

  it('ignores other keys', () => {
    expect(keyAction({ key: 'a', hasOnSearch: true })).toBe('none')
  })
})

describe('isSearchFieldClearVisible', () => {
  it('follows the committed value outside a composition', () => {
    expect(isSearchFieldClearVisible({ value: '', composingValue: null, readOnly: false })).toBe(
      false,
    )
    expect(isSearchFieldClearVisible({ value: 'a', composingValue: null, readOnly: false })).toBe(
      true,
    )
  })

  it('follows the composing value during a composition', () => {
    expect(isSearchFieldClearVisible({ value: '', composingValue: 'に', readOnly: false })).toBe(
      true,
    )
    expect(isSearchFieldClearVisible({ value: 'a', composingValue: '', readOnly: false })).toBe(
      false,
    )
  })

  it('is hidden when read-only', () => {
    expect(isSearchFieldClearVisible({ value: 'a', composingValue: null, readOnly: true })).toBe(
      false,
    )
  })
})

describe('getSearchFieldClearProps', () => {
  it('is out of the tab order, named and points at the Input', () => {
    const { props } = clearProps()
    expect(props.tabIndex).toBe(-1)
    expect(props['aria-label']).toBe('Clear search')
    expect(props['aria-controls']).toBe('input-1')
    expect(props['aria-hidden']).toBeUndefined()
    expect(props.style).toBeUndefined()
  })

  it('writes no name when the application names the Clear', () => {
    expect(clearProps({ label: undefined }).props['aria-label']).toBeUndefined()
  })

  it('is hidden while hydrating', () => {
    expect(clearProps({ hideUntilHydrated: true }).props.style).toEqual({ visibility: 'hidden' })
  })

  it('clears on click', () => {
    const { props, onClear } = clearProps()
    const event = new Event('click')
    props.onClick(event)
    expect(onClear).toHaveBeenCalledWith(event)
  })

  it.each([
    { name: 'disabled', options: { disabled: true } },
    { name: 'read-only', options: { readOnly: true } },
    { name: 'not visible', options: { visible: false } },
  ])('does nothing on click while $name', ({ options }) => {
    const { props, onClear } = clearProps(options)
    props.onClick(new Event('click'))
    expect(onClear).not.toHaveBeenCalled()
  })
})

describe('state', () => {
  it('fills the Root from the committed value', () => {
    expect(
      getSearchFieldRootState({ value: 'a', disabled: false, readOnly: true, loading: true }),
    ).toEqual({ filled: true, disabled: false, readOnly: true, loading: true })
    expect(
      getSearchFieldRootState({ value: '', disabled: true, readOnly: false, loading: false }),
    ).toEqual({ filled: false, disabled: true, readOnly: false, loading: false })
  })

  it('gives the Clear and the Icon their state', () => {
    expect(getSearchFieldClearState({ visible: true, disabled: false, loading: true })).toEqual({
      visible: true,
      disabled: false,
      loading: true,
    })
    expect(getSearchFieldIconState({ disabled: true, loading: false })).toEqual({
      disabled: true,
      loading: false,
    })
  })
})

describe('event details', () => {
  it('creates cancelable change details with the reason and trigger', () => {
    const trigger = { tagName: 'BUTTON' } as unknown as Element
    const details = createSearchFieldChangeDetails('clear-press', new Event('click'), trigger)
    expect(details.reason).toBe('clear-press')
    expect(details.trigger).toBe(trigger)
    details.cancel()
    expect(details.isCanceled).toBe(true)
  })

  it('creates search details with the keyboard reason', () => {
    const event = new Event('keydown')
    const details = createSearchFieldSearchDetails(event)
    expect(details.reason).toBe('keyboard')
    expect(details.event).toBe(event)
  })
})
