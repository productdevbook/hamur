import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { fireEvent as domFireEvent } from '@testing-library/dom'
import { ContextMenu } from '../../src/context-menu'
import { flush, isJSDOM, render, screen } from './helpers'

// Upstream runs the suite on fake timers that also advance with real time.
const tick = async (ms: number) => {
  vi.advanceTimersByTime(ms)
  await flush()
}

const touch = (target: Element, clientX: number, clientY: number, identifier = 0) =>
  new Touch({ identifier, target, clientX, clientY })

function Menu(props: { root?: Record<string, any>; popup?: Record<string, any> } = {}) {
  return h(ContextMenu.Root, props.root ?? null, () => [
    h(ContextMenu.Trigger, { 'data-testid': 'trigger' }, () => 'Right click me'),
    h(ContextMenu.Portal, null, () =>
      h(ContextMenu.Positioner, null, () => h(ContextMenu.Popup, props.popup ?? null)),
    ),
  ])
}

// `Date` stays real: Vue skips a listener attached in the same millisecond as the event reaching
// an earlier listener on its path, and a frozen clock puts a popup mounted on open in that window.
const FAKE_TIMERS = {
  shouldAdvanceTime: true,
  toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] as const,
}

// Slimmed (BN-356) to the titles only this translation covers: the neutral run skips both
// (`packages/ui-vue/test/neutral/divergences.ts`); the rest of upstream's file runs there.
describe('<ContextMenu.Trigger />', () => {
  beforeEach(() => {
    vi.useFakeTimers(FAKE_TIMERS)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  describe.skipIf(isJSDOM)('long press', () => {
    it('should open menu on long press on touchscreen devices', async () => {
      await render(() => Menu())

      const trigger = screen.getByTestId('trigger')
      domFireEvent.touchStart(trigger, { touches: [touch(trigger, 100, 100)] })

      await tick(500)

      expect(screen.queryByRole('menu')).not.toBe(null)
    })

    it('keeps a pending long press when touch movement stays within the threshold', async () => {
      await render(() => Menu())

      const trigger = screen.getByTestId('trigger')
      domFireEvent.touchStart(trigger, { touches: [touch(trigger, 100, 100)] })
      domFireEvent.touchMove(trigger, { touches: [touch(trigger, 105, 105)] })

      await tick(500)

      expect(screen.queryByRole('menu')).not.toBe(null)
    })
  })
})
