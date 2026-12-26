import { describe, expect, it } from 'vitest'
import { MenuTriggerMouseUp } from '../src/popups/menuTrigger'

// Runs in Node, as on a server: there is no `document`.
describe('MenuTriggerMouseUp', () => {
  it('connectOpenedByHover does not reach for the document when not opened by hover', () => {
    expect(typeof document).toBe('undefined')
    const mouseUp = new MenuTriggerMouseUp(() => ({
      store: { select: () => null, context: { allowMouseUpTriggerRef: { current: false } } },
      floatingTreeRoot: { events: { emit() {} } },
      getTriggerElement: () => null,
    }))

    expect(mouseUp.connectOpenedByHover(false)).toBe(undefined)
    expect(mouseUp.connectOpenedByHover(true)).toBe(undefined)
  })
})
