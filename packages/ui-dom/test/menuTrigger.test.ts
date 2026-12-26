import { describe, expect, it } from 'vitest'
import { getMenuFilterKeyAction } from '../src/popups/menuFilter'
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

it('ignores a composing Enter despite ordinary key codes', () => {
  const event = {
    key: 'Enter',
    which: 13,
    keyCode: 13,
    isComposing: true,
    altKey: false,
    ctrlKey: false,
    shiftKey: false,
    metaKey: false,
  }
  expect(
    getMenuFilterKeyAction(event, {
      orientation: 'vertical',
      rtl: false,
      hasActiveItem: true,
      activeItemOpensSubmenu: false,
      hasValue: true,
      caretAtStart: false,
      caretAtEnd: true,
    }),
  ).toBe('ignore')
})
