import { describe, expect, it } from 'vitest'
import {
  claimSelectedIndex,
  findAutofillMatchIndex,
  getAlignedPopupBox,
  getScrollArrowTargetScrollTop,
  getScrollArrowVisibility,
  getSelectFieldStringValue,
  getSerializedSelectValue,
  hasSelectedValue,
  isDragSelectionDistance,
  isItemValueSelected,
  parseMaxPopupHeight,
  planAlignedScroll,
  resolveAlignedPopupPlacement,
  resolveItemsChange,
  toggleSelectedItem,
} from '../src/select'
import { defaultItemEquality } from '../src/item-equality'

const byId = (a: { id: number }, b: { id: number }) => a.id === b.id
const toLabel = (item: string) => `label ${item}`

const rect = (top: number, left: number, width: number, height: number) => ({
  top,
  left,
  width,
  height,
  right: left + width,
  bottom: top + height,
})

describe('select value', () => {
  it.each([
    { name: 'null', value: null, mode: 'single', expected: false },
    { name: 'an empty string', value: '', mode: 'single', expected: false },
    { name: 'a string', value: 'a', mode: 'single', expected: true },
    { name: 'an empty list in multiple mode', value: [], mode: 'multiple', expected: false },
    { name: 'a list in multiple mode', value: ['a'], mode: 'multiple', expected: true },
    { name: 'a list in single mode', value: [], mode: 'single', expected: true },
  ] as const)('has a selected value for $name', ({ value, mode, expected }) => {
    expect(hasSelectedValue(value, mode, undefined)).toBe(expected)
  })

  it('serializes the shared input only in single mode', () => {
    const calls: unknown[] = []
    const toValue = (item: unknown) => {
      calls.push(item)
      return `v:${String(item)}`
    }
    expect(getSerializedSelectValue(['a', 'b'], true, toValue)).toBe('')
    expect(calls).toEqual([])
    expect(getSerializedSelectValue('a', false, toValue)).toBe('v:a')
    expect(getSelectFieldStringValue(['a', 'b'], true, toValue)).toEqual(['v:a', 'v:b'])
    expect(getSelectFieldStringValue('a', false, toValue)).toBe('v:a')
  })

  it('selects by comparer in single and multiple mode', () => {
    expect(isItemValueSelected({ id: 1 }, { id: 1 }, false, byId as never)).toBe(true)
    expect(isItemValueSelected([{ id: 1 }], { id: 1 }, true, byId as never)).toBe(true)
    expect(isItemValueSelected([{ id: 1 }], { id: 2 }, true, byId as never)).toBe(false)
    // A list is not a selection in single mode unless the comparer says so.
    expect(isItemValueSelected(['a'], 'a', false, defaultItemEquality)).toBe(false)
    expect(isItemValueSelected(null, null, false, defaultItemEquality)).toBe(true)
  })

  it('toggles an item in a list and starts a list from a non-array', () => {
    expect(toggleSelectedItem(['a', 'b'], 'a', true, defaultItemEquality)).toEqual(['b'])
    expect(toggleSelectedItem(['a'], 'b', false, defaultItemEquality)).toEqual(['a', 'b'])
    expect(toggleSelectedItem(null, 'b', false, defaultItemEquality)).toEqual(['b'])
  })

  it('matches browser autofill by value, label, then rendered text', () => {
    const values = ['us', 'de', 'fr']
    const rendered = ['United States', 'Germany', 'France']
    expect(findAutofillMatchIndex(values, rendered, 'DE', undefined, undefined)).toBe(1)
    expect(findAutofillMatchIndex(values, rendered, 'LABEL FR', undefined, toLabel)).toBe(2)
    expect(findAutofillMatchIndex(values, rendered, 'france', undefined, undefined)).toBe(2)
    expect(findAutofillMatchIndex(values, rendered, 'nowhere', undefined, undefined)).toBe(-1)
  })

  it('drops a selection that left the registered items', () => {
    const base = { comparer: defaultItemEquality, initialValue: null }
    expect(
      resolveItemsChange({ ...base, previousSize: 0, values: ['a'], value: 'x', multiple: false }),
    ).toBeNull()
    expect(
      resolveItemsChange({ ...base, previousSize: 2, values: ['a'], value: 'a', multiple: false }),
    ).toBeNull()
    expect(
      resolveItemsChange({ ...base, previousSize: 2, values: ['a'], value: 'x', multiple: false }),
    ).toEqual({ nextValue: null, clearSelection: true })
    expect(
      resolveItemsChange({
        ...base,
        initialValue: 'a',
        previousSize: 2,
        values: ['a'],
        value: 'x',
        multiple: false,
      }),
    ).toEqual({ nextValue: 'a', clearSelection: false })
    expect(
      resolveItemsChange({
        ...base,
        previousSize: 2,
        values: ['a', 'b'],
        value: ['a', 'x'],
        multiple: true,
      }),
    ).toEqual({ nextValue: ['a'], clearSelection: false })
    expect(
      resolveItemsChange({
        ...base,
        previousSize: 2,
        values: ['a'],
        value: ['x'],
        multiple: true,
      }),
    ).toEqual({ nextValue: [], clearSelection: true })
  })

  it('has an item claim the selected index', () => {
    const base = { comparer: defaultItemEquality, values: ['a', 'b', 'c'] }
    expect(
      claimSelectedIndex({
        ...base,
        index: 1,
        itemValue: 'b',
        selectedValue: 'b',
        multiple: false,
        currentIndex: null,
      }),
    ).toEqual({ nextIndex: 1, claims: true, releasesText: false })
    expect(
      claimSelectedIndex({
        ...base,
        index: 0,
        itemValue: 'a',
        selectedValue: 'b',
        multiple: false,
        currentIndex: 1,
      }),
    ).toEqual({ nextIndex: 1, claims: false, releasesText: false })
    // The first selected item in the list owns the alignment in multiple mode.
    expect(
      claimSelectedIndex({
        ...base,
        index: 2,
        itemValue: 'c',
        selectedValue: ['b', 'c'],
        multiple: true,
        currentIndex: 1,
      }),
    ).toEqual({ nextIndex: 1, claims: false, releasesText: false })
    expect(
      claimSelectedIndex({
        ...base,
        index: 1,
        itemValue: 'b',
        selectedValue: ['c'],
        multiple: true,
        currentIndex: 1,
      }),
    ).toEqual({ nextIndex: 2, claims: false, releasesText: true })
  })

  it('counts a drag past 8px as a selection', () => {
    expect(isDragSelectionDistance(7)).toBe(false)
    expect(isDragSelectionDistance(-8)).toBe(true)
  })
})

describe('select scrolling', () => {
  it('shows the arrows by the scroll offset, with the edge tolerance', () => {
    expect(getScrollArrowVisibility(0, 500, 200)).toEqual({ up: false, down: true })
    expect(getScrollArrowVisibility(150, 500, 200)).toEqual({ up: true, down: true })
    expect(getScrollArrowVisibility(299.5, 500, 200)).toEqual({ up: true, down: false })
    expect(getScrollArrowVisibility(0, 200, 200)).toEqual({ up: false, down: false })
  })

  const items = Array.from({ length: 10 }, (_, i) => ({ offsetTop: i * 30, offsetHeight: 30 }))

  it('scrolls an arrow to the next whole item', () => {
    // 100px high scroller of 300px content, arrow 10px high, scrolled to 100.
    expect(getScrollArrowTargetScrollTop(items, false, 100, 100, 10, 200)).toBe(
      items[6].offsetTop + 30 - 100 + 10,
    )
    expect(getScrollArrowTargetScrollTop(items, true, 100, 100, 10, 200)).toBe(
      items[3].offsetTop - 10,
    )
    expect(getScrollArrowTargetScrollTop(items, true, 0, 100, 10, 200)).toBe(0)
    // The last item is already in view: the end of the scroller.
    expect(getScrollArrowTargetScrollTop(items, false, 210, 100, 10, 200)).toBe(200)
  })

  it('reads a pixel max height only', () => {
    expect(parseMaxPopupHeight('320px')).toBe(320)
    expect(parseMaxPopupHeight('none')).toBe(Infinity)
    expect(parseMaxPopupHeight('50%')).toBe(Infinity)
    expect(parseMaxPopupHeight('0px')).toBe(Infinity)
  })
})

describe('select item alignment', () => {
  const triggerRect = rect(300, 100, 200, 40)
  const positionerRect = rect(280, 90, 220, 400)
  const params = {
    direction: 'ltr' as const,
    triggerRect,
    positionerRect,
    marginTop: Number.NaN,
    marginBottom: Number.NaN,
    minHeight: Number.NaN,
    borderBottom: 0,
    viewportHeight: 800,
    viewportWidth: 1000,
  }

  it('uses the default margins and minimum height when they are unset', () => {
    const box = getAlignedPopupBox(params)
    expect(box.marginTop).toBe(10)
    expect(box.marginBottom).toBe(10)
    expect(box.minHeight).toBe(100)
    expect(box.viewportHeight).toBe(780)
  })

  it('aligns the selected text over the value', () => {
    const box = getAlignedPopupBox({
      ...params,
      valueRect: rect(310, 110, 100, 20),
      textRect: rect(380, 120, 100, 20),
    })
    // The text centre sits 110px under the positioner top, the value centre 20px under the
    // trigger top: the popup grows by the 90px difference.
    const plain = getAlignedPopupBox(params)
    expect(box.idealHeight - plain.idealHeight).toBe(90)
    expect(box.left).toBe(90 + (110 - 120))
  })

  it('mirrors the left in a right-to-left page and clamps it into the viewport', () => {
    expect(getAlignedPopupBox({ ...params, direction: 'rtl' }).left).toBe(300 - 220)
    expect(getAlignedPopupBox({ ...params, triggerRect: rect(300, -50, 200, 40) }).left).toBe(5)
    expect(getAlignedPopupBox({ ...params, triggerRect: rect(300, 950, 200, 40) }).left).toBe(
      1000 - 5 - 220,
    )
  })

  it('falls back when the trigger is near the top edge or the popup is too short', () => {
    const box = getAlignedPopupBox(params)
    const common = {
      box,
      positionerRect,
      scrollHeight: 400,
      maxScrollTop: 100,
      maxPopupHeight: Infinity,
    }
    expect(resolveAlignedPopupPlacement({ ...common, triggerRect: rect(5, 100, 200, 40) })).toEqual(
      { fallback: true },
    )
    expect(resolveAlignedPopupPlacement({ ...common, triggerRect }).fallback).toBe(false)
    expect(
      resolveAlignedPopupPlacement({
        ...common,
        triggerRect,
        box: { ...box, height: 20, minHeight: 100 },
      }),
    ).toEqual({ fallback: true })
  })

  it('pins the popup to the bottom when the list needs no scrolling to the end', () => {
    const box = getAlignedPopupBox(params)
    const placement = resolveAlignedPopupPlacement({
      box,
      triggerRect,
      positionerRect,
      scrollHeight: 400,
      maxScrollTop: 1000,
      maxPopupHeight: Infinity,
    })
    expect(placement).toMatchObject({ fallback: false, isTopPositioned: false })
  })

  it('keeps the transform origin inside the popup and guards a zero height', () => {
    const box = getAlignedPopupBox(params)
    const base = {
      box,
      triggerRect,
      scrollHeight: 400,
      maxScrollTop: 1000,
      maxPopupHeight: Infinity,
    }
    const placement = resolveAlignedPopupPlacement({
      ...base,
      positionerRect: rect(280, 90, 220, 400),
      textRect: rect(800, 100, 100, 20),
    })
    expect(placement).toMatchObject({ transformOriginY: 100 })
    const collapsed = resolveAlignedPopupPlacement({
      ...base,
      positionerRect: rect(280, 90, 220, 0),
      textRect: rect(500, 100, 100, 20),
    })
    expect(collapsed).toMatchObject({ transformOriginY: 50 })
  })
})

describe('select aligned scroll', () => {
  const base = {
    currentHeight: 200,
    maxAvailableHeight: 400,
    maxScrollTop: 100,
    isBottomPositioned: false,
  }

  it('consumes the scroll in height, then stops at the edge', () => {
    expect(
      planAlignedScroll({
        ...base,
        scrollTop: 100,
        isTopPositioned: true,
        isBottomPositioned: false,
      }),
    ).toEqual({ kind: 'edge', height: null, scrollTop: 100, reachedMaxHeight: false })
    expect(
      planAlignedScroll({
        ...base,
        scrollTop: 0.5,
        isTopPositioned: false,
        isBottomPositioned: true,
      }),
    ).toEqual({ kind: 'edge', height: 200.5, scrollTop: 0, reachedMaxHeight: false })
  })

  it('grows the popup while it is below its maximum', () => {
    const plan = planAlignedScroll({
      ...base,
      scrollTop: 40,
      isTopPositioned: false,
      isBottomPositioned: true,
    })
    expect(plan).toMatchObject({ kind: 'grow', height: 240, reachedMaxHeight: false })
  })

  it('marks the maximum reached and keeps the extra scroll', () => {
    const plan = planAlignedScroll({
      ...base,
      currentHeight: 390,
      maxScrollTop: 100,
      scrollTop: 60,
      isTopPositioned: false,
      isBottomPositioned: true,
    })
    expect(plan).toEqual({ kind: 'grow', height: 400, scrollTop: 50, reachedMaxHeight: true })
  })
})
