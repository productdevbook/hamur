import { describe, expect, it } from 'vitest'
import * as core from '../src/index'
import {
  getHiddenInputStyle,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '../src/checked-control'
import { styleToString } from '../src/props'

const api = core as Record<string, any>
const built = api.visuallyHiddenStyle != null

const ROW_5 = {
  clipPath: 'inset(50%)',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  border: 0,
  padding: 0,
  width: '1px',
  height: '1px',
  margin: '-1px',
  position: 'absolute',
}

describe.skipIf(!built)('visuallyHiddenStyle', () => {
  it('has the keys and values of row 5, in order', () => {
    expect(api.visuallyHiddenStyle).toEqual(ROW_5)
    expect(Object.keys(api.visuallyHiddenStyle)).toEqual(Object.keys(ROW_5))
  })

  it('is frozen', () => {
    expect(Object.isFrozen(api.visuallyHiddenStyle)).toBe(true)
  })

  it('is the style the hidden input uses', () => {
    expect(visuallyHiddenInput).toBe(api.visuallyHiddenStyle)
  })

  it('is what getVisuallyHiddenProps returns as its style', () => {
    expect(api.getVisuallyHiddenProps().style).toBe(api.visuallyHiddenStyle)
  })

  it('has the declarations of visuallyHiddenCssText', () => {
    expect(api.visuallyHiddenCssText).toBe(styleToString(api.visuallyHiddenStyle))
    expect(api.visuallyHiddenCssText).toContain('clip-path: inset(50%)')
    expect(api.visuallyHiddenCssText).toContain('position: absolute')
  })

  it('has no option with a default', () => {
    expect(
      Object.values(api.visuallyHiddenPrimitive.options).filter(
        (descriptor: any) => descriptor.default !== undefined,
      ),
    ).toEqual([])
  })
})

describe('the hidden input style', () => {
  it('keeps the declarations of the named input', () => {
    expect({ ...visuallyHiddenInput }).toEqual(ROW_5)
    expect(getHiddenInputStyle('field')).toBe(visuallyHiddenInput)
  })

  it('keeps the pinned values of the unnamed input', () => {
    expect({ ...visuallyHiddenInputPinned }).toEqual({
      clipPath: 'inset(50%)',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      border: 0,
      padding: 0,
      width: 0,
      height: 0,
      margin: 0,
      position: 'fixed',
      top: 0,
      left: 0,
    })
    expect(getHiddenInputStyle(undefined)).toBe(visuallyHiddenInputPinned)
  })
})
