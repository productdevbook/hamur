import { describe, expect, it } from 'vitest'
import {
  getAutocompleteBehavior,
  resolveAutocompleteFilter,
  resolveAutocompleteInputValue,
  resolveAutocompleteQuery,
  resolveInlineCompletion,
  shouldDropInlineCompletion,
} from '../src/autocomplete'

describe('autocomplete', () => {
  it('filters the items only in the modes that complete from the list', () => {
    expect(getAutocompleteBehavior('list', false)).toEqual({
      enableInline: false,
      staticItems: false,
    })
    expect(getAutocompleteBehavior('both', false)).toEqual({
      enableInline: true,
      staticItems: false,
    })
    expect(getAutocompleteBehavior('inline', false)).toEqual({
      enableInline: true,
      staticItems: true,
    })
    expect(getAutocompleteBehavior('none', false)).toEqual({
      enableInline: false,
      staticItems: true,
    })
    // Inline completion would write into a read-only input.
    expect(getAutocompleteBehavior('both', true).enableInline).toBe(false)
  })

  it('shows the inline completion before the controlled and the internal value', () => {
    const base = {
      enableInline: true,
      inlineInputValue: 'apple',
      isControlled: true,
      value: 'ap',
      internalValue: 'a',
    }
    expect(resolveAutocompleteInputValue(base)).toBe('apple')
    expect(resolveAutocompleteInputValue({ ...base, enableInline: false })).toBe('ap')
    expect(resolveAutocompleteInputValue({ ...base, inlineInputValue: '' })).toBe('ap')
    expect(resolveAutocompleteInputValue({ ...base, isControlled: false })).toBe('apple')
    expect(
      resolveAutocompleteInputValue({ ...base, isControlled: false, inlineInputValue: '' }),
    ).toBe('a')
    expect(resolveAutocompleteInputValue({ ...base, inlineInputValue: '', value: undefined })).toBe(
      '',
    )
  })

  it('queries by the typed value, trimmed, and not by the completion', () => {
    expect(
      resolveAutocompleteQuery({ isControlled: true, value: ' ap ', internalValue: 'x' }),
    ).toBe('ap')
    expect(
      resolveAutocompleteQuery({ isControlled: false, value: 'x', internalValue: ' y ' }),
    ).toBe('y')
    expect(
      resolveAutocompleteQuery({ isControlled: true, value: undefined, internalValue: 'x' }),
    ).toBe('')
  })

  it('passes on no filter for static items or a null filter', () => {
    const defaultFilter = () => true
    const own = () => false
    expect(resolveAutocompleteFilter(true, own, defaultFilter)).toBeNull()
    expect(resolveAutocompleteFilter(false, null, defaultFilter)).toBeNull()
    expect(resolveAutocompleteFilter(false, own, defaultFilter)).toBe(own)
    expect(resolveAutocompleteFilter(false, undefined, defaultFilter)).toBe(defaultFilter)
  })

  it('completes from a keyboard highlight and leaves a pointer highlight alone', () => {
    const base = {
      enableInline: true,
      highlightedValue: 'Apple',
      reason: 'keyboard',
      itemToStringValue: undefined,
    }
    expect(resolveInlineCompletion(base)).toBe('Apple')
    expect(resolveInlineCompletion({ ...base, reason: 'pointer' })).toBeUndefined()
    expect(resolveInlineCompletion({ ...base, highlightedValue: null })).toBe('')
    expect(resolveInlineCompletion({ ...base, enableInline: false })).toBe('')
    expect(resolveInlineCompletion({ ...base, itemToStringValue: () => 'custom' })).toBe('custom')
  })

  it('drops a completion a controlled value or a mode without inline cannot keep', () => {
    const base = { isControlled: false, enableInline: true, pendingInlineInputValue: 'x' }
    expect(shouldDropInlineCompletion(base)).toBe(false)
    expect(shouldDropInlineCompletion({ ...base, isControlled: true })).toBe(true)
    expect(shouldDropInlineCompletion({ ...base, enableInline: false })).toBe(true)
    // Nothing to drop: avoids a no-op update that keeps the component dirty.
    expect(
      shouldDropInlineCompletion({ ...base, isControlled: true, pendingInlineInputValue: '' }),
    ).toBe(false)
  })
})
