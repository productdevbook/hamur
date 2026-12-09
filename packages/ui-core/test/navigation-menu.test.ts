import { describe, expect, it } from 'vitest'
import {
  getNavigationMenuActivationDirection,
  getNavigationMenuMutationBaseline,
  getNavigationMenuPlacement,
  parseNavigationMenuFixedSize,
  shouldSkipNavigationMenuAutoSizeSync,
} from '../src/navigation-menu'

describe('navigation-menu', () => {
  describe('getNavigationMenuActivationDirection', () => {
    it.each([
      { orientation: 'horizontal', next: { left: 120, top: 0 }, expected: 'right' },
      { orientation: 'horizontal', next: { left: 20, top: 0 }, expected: 'left' },
      { orientation: 'vertical', next: { left: 0, top: 80 }, expected: 'down' },
      { orientation: 'vertical', next: { left: 0, top: 10 }, expected: 'up' },
    ] as const)('moves $expected in a $orientation menu', ({ orientation, next, expected }) => {
      expect(getNavigationMenuActivationDirection({ left: 50, top: 50 }, next, orientation)).toBe(
        expected,
      )
    })

    it('ignores movement along the other axis and no movement', () => {
      expect(
        getNavigationMenuActivationDirection(
          { left: 50, top: 50 },
          { left: 50, top: 90 },
          'horizontal',
        ),
      ).toBe(null)
      expect(
        getNavigationMenuActivationDirection(
          { left: 50, top: 50 },
          { left: 90, top: 50 },
          'vertical',
        ),
      ).toBe(null)
      expect(
        getNavigationMenuActivationDirection(
          { left: 50, top: 50 },
          { left: 50, top: 50 },
          'horizontal',
        ),
      ).toBe(null)
    })
  })

  describe('getNavigationMenuPlacement', () => {
    const reference = { left: 100, top: 100, width: 40, height: 20 }

    it.each([
      {
        name: 'below',
        floating: { left: 80, top: 130, width: 80, height: 100 },
        expected: 'bottom',
      },
      { name: 'above', floating: { left: 80, top: -50, width: 80, height: 100 }, expected: 'top' },
      {
        name: 'to the right',
        floating: { left: 160, top: 90, width: 100, height: 40 },
        expected: 'right',
      },
      {
        name: 'to the left',
        floating: { left: -40, top: 90, width: 100, height: 40 },
        expected: 'left',
      },
    ] as const)('puts a popup $name the trigger', ({ floating, expected }) => {
      expect(getNavigationMenuPlacement(reference, floating)).toBe(expected)
    })

    it('prefers a side placement when the offsets tie', () => {
      expect(
        getNavigationMenuPlacement(
          { left: 0, top: 0, width: 10, height: 10 },
          { left: 20, top: 20, width: 10, height: 10 },
        ),
      ).toBe('right')
    })
  })

  describe('getNavigationMenuMutationBaseline', () => {
    const previous = { width: 200, height: 100 }

    it('keeps the last known size while the popup is on auto sizes', () => {
      for (const [width, height] of [
        ['', ''],
        ['auto', 'auto'],
        ['120px', 'auto'],
        ['', '80px'],
      ]) {
        expect(
          getNavigationMenuMutationBaseline({
            popupWidthVar: width,
            popupHeightVar: height,
            offsetWidth: 10,
            offsetHeight: 10,
            previous,
          }),
        ).toEqual({ size: previous, syncPositioner: false })
      }
    })

    it('measures the popup while it is resizing and falls back to the last size at 0', () => {
      expect(
        getNavigationMenuMutationBaseline({
          popupWidthVar: '120px',
          popupHeightVar: '80px',
          offsetWidth: 130,
          offsetHeight: 85,
          previous,
        }),
      ).toEqual({ size: { width: 130, height: 85 }, syncPositioner: true })
      expect(
        getNavigationMenuMutationBaseline({
          popupWidthVar: '120px',
          popupHeightVar: '80px',
          offsetWidth: 0,
          offsetHeight: 0,
          previous,
        }),
      ).toEqual({ size: previous, syncPositioner: true })
    })
  })

  describe('shouldSkipNavigationMenuAutoSizeSync', () => {
    it('skips when another item was active and the switch is a click or not a touch', () => {
      expect(
        shouldSkipNavigationMenuAutoSizeSync({
          value: 'a',
          itemValue: 'b',
          eventType: 'click',
          pointerType: 'touch',
        }),
      ).toBe(true)
      expect(
        shouldSkipNavigationMenuAutoSizeSync({
          value: 'a',
          itemValue: 'b',
          eventType: 'mouseenter',
          pointerType: 'mouse',
        }),
      ).toBe(true)
    })

    it('does not skip for a touch hover, for the same item or for a closed menu', () => {
      expect(
        shouldSkipNavigationMenuAutoSizeSync({
          value: 'a',
          itemValue: 'b',
          eventType: 'mouseenter',
          pointerType: 'touch',
        }),
      ).toBe(false)
      expect(
        shouldSkipNavigationMenuAutoSizeSync({
          value: 'a',
          itemValue: 'a',
          eventType: 'click',
          pointerType: 'mouse',
        }),
      ).toBe(false)
      expect(
        shouldSkipNavigationMenuAutoSizeSync({
          value: null,
          itemValue: 'a',
          eventType: 'click',
          pointerType: 'mouse',
        }),
      ).toBe(false)
    })
  })

  describe('parseNavigationMenuFixedSize', () => {
    it('reads the pixel values of the custom properties', () => {
      expect(parseNavigationMenuFixedSize('120px', '80.5px')).toEqual({ width: 120, height: 80.5 })
    })

    it('has none unless both are positive numbers', () => {
      expect(parseNavigationMenuFixedSize('', '80px')).toBe(null)
      expect(parseNavigationMenuFixedSize('120px', 'auto')).toBe(null)
      expect(parseNavigationMenuFixedSize('0px', '80px')).toBe(null)
      expect(parseNavigationMenuFixedSize('-5px', '80px')).toBe(null)
    })
  })
})
