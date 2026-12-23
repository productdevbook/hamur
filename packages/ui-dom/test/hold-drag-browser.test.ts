import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { HoldDrag } from '../src/hold-drag'
import type { HoldDragGesture } from '../src/hold-drag'
import { createTouch } from './touch'

const chromium =
  typeof document !== 'undefined' && process.env.VITEST_ENV !== 'webkit'
    ? /Chrome\//.test(navigator.userAgent)
    : false

// Longer than the first touch takes to reach the page on a busy machine.
const HOLD = 600

/** Chromium only: it is the one engine whose driver sends real touches that scroll. */
describe.skipIf(!chromium)('HoldDrag with real touches', () => {
  let touch: Awaited<ReturnType<typeof createTouch>>
  const cleanups: (() => void)[] = []
  let log: string[]
  let scroller: HTMLElement
  beforeAll(async () => {
    touch = await createTouch()
  })
  beforeEach(() => {
    log = []
    scroller = document.createElement('div')
    scroller.style.cssText =
      'position:fixed;top:0;left:0;width:300px;height:300px;overflow:auto;background:white'
    const surface = document.createElement('div')
    surface.style.cssText = 'height:2000px;touch-action:manipulation;user-select:none'
    surface.textContent = 'surface'
    scroller.append(surface)
    document.body.append(scroller)
    const end = (name: string) => (gesture: HoldDragGesture) =>
      log.push(gesture.started ? name : `${name} before the drag`)
    const drag = new HoldDrag({
      holdDelay: () => HOLD,
      threshold: 0,
      onStart: () => log.push('start'),
      onMove: () => {},
      onRelease: end('release'),
      onCancel: end('cancel'),
      onEscape: () => {},
    })
    cleanups.push(drag.watchTouch(surface), () => drag.end())
    const down = (event: PointerEvent) =>
      drag.start(event, { capture: surface, needsHold: true, data: {} })
    surface.addEventListener('pointerdown', down)
  })
  afterEach(async () => {
    await touch.reset()
    for (const cleanup of cleanups.splice(0)) cleanup()
    document.body.innerHTML = ''
  })

  it('leaves a swipe to scrolling', async () => {
    await touch.start(150, 250)
    await touch.move(150, 100)
    await touch.end()
    expect(log).not.toContain('start')
    await expect.poll(() => scroller.scrollTop).toBeGreaterThan(50)
    expect(log).not.toContain('start')
  })

  it('drags after the hold and does not scroll', async () => {
    await touch.start(150, 250)
    await expect.poll(() => log).toEqual(['start'])
    await touch.move(150, 100)
    await touch.end()
    await expect.poll(() => log).toEqual(['start', 'release'])
    expect(scroller.scrollTop).toBe(0)
  })
})
