import { describe, expect, it, vi } from 'vitest'
import {
  COMPOSITE_COLS_WARNING,
  COMPOSITE_GRID_PROPS_WITHOUT_COLS_WARNING,
  getCompositeDisabledIndices,
  getCompositeItemDisabledProps,
  getCompositeItemSizesWarning,
  getCompositeItemState,
  getCompositeItemTabIndex,
  getCompositeRootState,
  isCompositeGridCols,
  isCompositeItemSkipped,
} from '../src/composite'
import { getToolbarDisabledIndices } from '../src/toolbar'

describe('composite', () => {
  it('skips only the items that are disabled and not focusable when disabled', () => {
    expect(isCompositeItemSkipped({ disabled: false, focusableWhenDisabled: false })).toBe(false)
    expect(isCompositeItemSkipped({ disabled: true, focusableWhenDisabled: true })).toBe(false)
    expect(isCompositeItemSkipped({ disabled: true, focusableWhenDisabled: false })).toBe(true)
  })

  it('derives the disabled indices from the registered items', () => {
    const items = [
      { index: 0, disabled: false, focusableWhenDisabled: true },
      { index: 1, disabled: true, focusableWhenDisabled: true },
      { index: 2, disabled: true, focusableWhenDisabled: false },
      { index: 4, disabled: true, focusableWhenDisabled: false },
    ]
    expect(getCompositeDisabledIndices(items)).toEqual([2, 4])
    expect(getCompositeDisabledIndices([])).toEqual([])
  })

  it('gives Toolbar the same disabled indices', () => {
    const items = [
      { index: 0, disabled: true, focusableWhenDisabled: false },
      { index: 1, disabled: true, focusableWhenDisabled: true },
    ]
    expect(getToolbarDisabledIndices(items)).toEqual(getCompositeDisabledIndices(items))
  })

  it('puts the tab stop on the highlighted item unless it is skipped', () => {
    const item = { disabled: false, focusableWhenDisabled: true }
    expect(getCompositeItemTabIndex({ ...item, index: 1, highlightedIndex: 1 })).toBe(0)
    expect(getCompositeItemTabIndex({ ...item, index: 0, highlightedIndex: 1 })).toBe(-1)
    expect(
      getCompositeItemTabIndex({ ...item, disabled: true, index: 1, highlightedIndex: 1 }),
    ).toBe(0)
    expect(
      getCompositeItemTabIndex({
        disabled: true,
        focusableWhenDisabled: false,
        index: 1,
        highlightedIndex: 1,
      }),
    ).toBe(-1)
  })

  it('writes aria-disabled and prevents mousedown on a skipped item only', () => {
    expect(getCompositeItemDisabledProps({ disabled: false, focusableWhenDisabled: true })).toEqual(
      {
        'aria-disabled': undefined,
        onMouseDown: undefined,
      },
    )

    const focusable = getCompositeItemDisabledProps({ disabled: true, focusableWhenDisabled: true })
    expect(focusable['aria-disabled']).toBe('true')
    expect(focusable.onMouseDown).toBeUndefined()

    const skipped = getCompositeItemDisabledProps({ disabled: true, focusableWhenDisabled: false })
    expect(skipped['aria-disabled']).toBe('true')
    const event = { preventDefault: vi.fn() }
    skipped.onMouseDown(event)
    expect(event.preventDefault).toHaveBeenCalledOnce()
  })

  it('builds the state of each part', () => {
    expect(getCompositeRootState('vertical')).toEqual({ orientation: 'vertical' })
    expect(
      getCompositeItemState({ disabled: true, focusableWhenDisabled: false, orientation: 'both' }),
    ).toEqual({ disabled: true, focusable: false, orientation: 'both' })
  })

  it('accepts only a positive integer as cols', () => {
    expect(isCompositeGridCols(3)).toBe(true)
    expect(isCompositeGridCols(0)).toBe(false)
    expect(isCompositeGridCols(-2)).toBe(false)
    expect(isCompositeGridCols(1.5)).toBe(false)
    expect(isCompositeGridCols(Number.NaN)).toBe(false)
    expect(isCompositeGridCols(undefined)).toBe(false)
  })

  it('words the development warnings', () => {
    expect(COMPOSITE_COLS_WARNING).toMatch(/^Composite: `cols` must be a positive integer/)
    expect(COMPOSITE_GRID_PROPS_WITHOUT_COLS_WARNING).toMatch(/ignored without `cols`/)
    expect(getCompositeItemSizesWarning(2, 3)).toMatch(/has 2 entries for 3 items/)
  })
})
