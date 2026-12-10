import { describe, expect, it } from 'vitest'
import {
  SEGMENT_INDICATOR_CSS_VARS,
  TAB_INDICATOR_CSS_VARS,
  getIndicatorRenderState,
  getSegmentGroupRootProps,
  getSegmentIndicatorRenderState,
  getSegmentIndicatorTransition,
  getTabIndicatorRenderState,
  segmentGroupStateAttributes,
  segmentIndicatorStateAttributes,
  segmentItemStateAttributes,
} from '../src'

const geometry = { left: 59, right: 63, top: 3, bottom: 3, width: 64, height: 30 }

describe('getSegmentIndicatorRenderState', () => {
  it('is hidden with no style before a measure', () => {
    expect(getSegmentIndicatorRenderState(null)).toEqual({
      position: null,
      size: null,
      style: undefined,
      hidden: true,
    })
  })

  it('writes the six --active-segment-* variables in px', () => {
    expect(getSegmentIndicatorRenderState(geometry)).toEqual({
      position: { left: 59, right: 63, top: 3, bottom: 3 },
      size: { width: 64, height: 30 },
      style: {
        '--active-segment-left': '59px',
        '--active-segment-right': '63px',
        '--active-segment-top': '3px',
        '--active-segment-bottom': '3px',
        '--active-segment-width': '64px',
        '--active-segment-height': '30px',
      },
      hidden: false,
    })
  })

  it.each([
    { name: 'width', size: { width: 0 } },
    { name: 'height', size: { height: 0 } },
  ])('stays hidden while the $name is 0', ({ size }) => {
    expect(getSegmentIndicatorRenderState({ ...geometry, ...size }).hidden).toBe(true)
  })
})

describe('getIndicatorRenderState', () => {
  it('reads the variable names from its second argument', () => {
    expect(getIndicatorRenderState(geometry, SEGMENT_INDICATOR_CSS_VARS)).toEqual(
      getSegmentIndicatorRenderState(geometry),
    )
    expect(Object.keys(getIndicatorRenderState(geometry, TAB_INDICATOR_CSS_VARS).style!)).toEqual(
      Object.keys(getTabIndicatorRenderState(geometry).style!),
    )
  })

  it('gives Tabs the same output through getTabIndicatorRenderState', () => {
    const generic = getIndicatorRenderState(geometry, TAB_INDICATOR_CSS_VARS)
    expect(getTabIndicatorRenderState(geometry)).toEqual({
      activeTabPosition: generic.position,
      activeTabSize: generic.size,
      style: generic.style,
      hidden: generic.hidden,
    })
  })
})

describe('getSegmentIndicatorTransition', () => {
  it.each([
    { name: 'a value change between two values', from: 'day', to: 'week', expected: 'move' },
    { name: 'the first value', from: null, to: 'week', expected: 'resize' },
    { name: 'the value cleared', from: 'week', to: null, expected: 'resize' },
    { name: 'the same value', from: 'week', to: 'week', expected: 'resize' },
    { name: 'NaN to NaN', from: Number.NaN, to: Number.NaN, expected: 'resize' },
    { name: '0 to -0', from: 0, to: -0, expected: 'move' },
  ])('treats $name as a $expected', ({ from, to, expected }) => {
    expect(getSegmentIndicatorTransition(from, to, 'value')).toBe(expected)
  })

  it('treats a layout change as a resize even when the value differs', () => {
    expect(getSegmentIndicatorTransition('day', 'week', 'resize')).toBe('resize')
  })
})

describe('getSegmentGroupRootProps', () => {
  it.each([{ orientation: 'horizontal' as const }, { orientation: 'vertical' as const }])(
    'sets aria-orientation to $orientation',
    ({ orientation }) => {
      expect(getSegmentGroupRootProps({ orientation })).toEqual({
        'aria-orientation': orientation,
      })
    },
  )
})

describe('state attributes', () => {
  it('maps the Root state without the value', () => {
    expect(segmentGroupStateAttributes.value()).toBeNull()
    expect(segmentGroupStateAttributes.orientation('vertical')).toEqual({
      'data-orientation': 'vertical',
    })
    expect(segmentGroupStateAttributes.valid(false)).toEqual({ 'data-invalid': '' })
  })

  it('maps the Item state as a radio plus the orientation', () => {
    expect(segmentItemStateAttributes.checked(true)).toEqual({ 'data-checked': '' })
    expect(segmentItemStateAttributes.checked(false)).toEqual({ 'data-unchecked': '' })
    expect(segmentItemStateAttributes.orientation('horizontal')).toEqual({
      'data-orientation': 'horizontal',
    })
  })

  it('maps the Indicator state', () => {
    const map = segmentIndicatorStateAttributes
    expect(map.value!('week')).toBeNull()
    expect(map.activationDirection!('right')).toEqual({ 'data-activation-direction': 'right' })
    expect(map.resizing!(true)).toEqual({ 'data-resizing': '' })
    expect(map.resizing!(false)).toBeNull()
    expect(map.orientation!('vertical')).toEqual({ 'data-orientation': 'vertical' })
  })
})
