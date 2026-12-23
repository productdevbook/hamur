import { describe, expect, it } from 'vitest'
import { HOLD_OR_LATCH_DELAY, getHoldEndAction } from '../src/hold-or-latch'
import type { HoldInterruptions } from '../src/hold-or-latch'

const interruptions: HoldInterruptions = {
  pointercancel: 'latch',
  lostpointercapture: 'stop',
  blur: 'abort',
  escape: 'stop',
}
const end = (given: Partial<Parameters<typeof getHoldEndAction>[0]>) =>
  getHoldEndAction({ cause: 'release', heldFor: 2000, active: true, interruptions, ...given })

describe('getHoldEndAction', () => {
  it('stops on a release after the delay and latches on a sooner one', () => {
    expect(end({ heldFor: HOLD_OR_LATCH_DELAY })).toBe('stop')
    expect(end({ heldFor: HOLD_OR_LATCH_DELAY - 1 })).toBe('latch')
  })

  it('latches when the capture does not run yet, however long the press', () => {
    expect(end({ active: false })).toBe('latch')
  })

  it.each([
    { cause: 'pointercancel', action: 'latch' },
    { cause: 'lostpointercapture', action: 'stop' },
    { cause: 'blur', action: 'abort' },
    { cause: 'escape', action: 'stop' },
  ] as const)('does what the component says for $cause', ({ cause, action }) => {
    expect(end({ cause, heldFor: 10 })).toBe(action)
    expect(end({ cause, active: false })).toBe(action)
  })
})
