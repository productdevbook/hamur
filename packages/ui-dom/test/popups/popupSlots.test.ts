import { describe, expect, it } from 'vitest'
import { getPositionerStyles } from '../../src/popups/anchorPositioning'
import { toStyleText } from '../../src/popups/anchoredPosition'
import { INITIAL_POSITIONER_STYLE } from '../../src/popups/popupSlots'

describe('INITIAL_POSITIONER_STYLE', () => {
  it('is the style of a positioner not placed yet', () => {
    expect(INITIAL_POSITIONER_STYLE).toBe(
      toStyleText(
        getPositionerStyles({
          isPositioned: false,
          adaptiveOrigin: false,
          resolvedPosition: 'fixed',
          sideX: 'left',
          sideY: 'top',
          x: 0,
          y: 0,
          floatingStyles: {},
        }),
      ),
    )
  })
})
