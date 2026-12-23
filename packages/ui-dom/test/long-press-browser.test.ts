import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { LongPressController } from '../src/long-press'

const canTouch = typeof document !== 'undefined' && navigator.userAgent.includes('Chrome')

/** Real touches through the DevTools protocol: only then does Chromium scroll, click and open menus. */
describe.skipIf(!canTouch)('LongPressController with a real touch', () => {
  type Session = { send(method: string, params: object): Promise<unknown> }
  let session: Session
  let controller: LongPressController | undefined
  beforeAll(async () => {
    session = (await import('vitest/browser')).cdp() as unknown as Session
  })
  afterEach(() => {
    controller?.dispose()
    document.body.innerHTML = ''
    window.scrollTo(0, 0)
  })

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  const touch = (type: string, ...points: { x: number; y: number }[]) => {
    const frame = window.frameElement
    const box = frame?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight)
    const scale = box.width / innerWidth
    return session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((point) => ({
        x: box.x + point.x * scale,
        y: box.y + point.y * scale,
      })),
    })
  }
  const setup = () => {
    document.body.innerHTML =
      '<div id="scroller" style="height:200px;overflow:auto"><div style="height:2000px">' +
      '<button id="area" style="width:200px;height:150px">Area</button></div></div>'
    const scroller = document.getElementById('scroller')!
    const element = document.getElementById('area')!
    const onLongPress = vi.fn()
    const onPressEnd = vi.fn()
    const onClick = vi.fn()
    element.addEventListener('click', onClick)
    controller = new LongPressController(() => ({ element, onLongPress, onPressEnd }))
    element.addEventListener('pointerdown', controller.onPointerDown)
    const box = element.getBoundingClientRect()
    const at = (dy = 0) => ({ x: box.x + 100, y: box.y + 120 + dy })
    return { scroller, onLongPress, onPressEnd, onClick, at }
  }

  it('fires once, does not scroll after the hold, and swallows the click', async () => {
    const { scroller, onLongPress, onPressEnd, onClick, at } = setup()
    await touch('touchStart', at())
    await wait(1200)
    expect(onLongPress).toHaveBeenCalledTimes(1)
    for (let dy = -10; dy >= -80; dy -= 10) await touch('touchMove', at(dy))
    await wait(100)
    expect(scroller.scrollTop).toBe(0)
    expect(onPressEnd).toHaveBeenCalledTimes(0)
    await touch('touchEnd')
    await wait(400)
    expect(onPressEnd.mock.calls[0][0]).toMatchObject({ reason: 'release', held: true })
    expect(onLongPress).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledTimes(0)
  })

  it('swallows the click of a press that Escape ended while it was held', async () => {
    const { onLongPress, onPressEnd, onClick, at } = setup()
    await touch('touchStart', at())
    await wait(1200)
    expect(onLongPress).toHaveBeenCalledTimes(1)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))
    expect(onPressEnd.mock.calls[0][0]).toMatchObject({ reason: 'cancel', held: true })
    await wait(700)
    await touch('touchEnd')
    await wait(400)
    expect(onClick).toHaveBeenCalledTimes(0)

    await touch('touchStart', at())
    await touch('touchEnd')
    await vi.waitFor(() => expect(onClick).toHaveBeenCalledTimes(1))
  })

  it('leaves a scroll and a tap to the browser', async () => {
    const { scroller, onLongPress, onPressEnd, onClick, at } = setup()
    await touch('touchStart', at())
    for (let dy = -10; dy >= -80; dy -= 10) await touch('touchMove', at(dy))
    await vi.waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(0))
    await touch('touchEnd')
    expect(onPressEnd).toHaveBeenCalledTimes(1)
    expect(onPressEnd.mock.calls[0][0].held).toBe(false)
    await wait(600)
    expect(onLongPress).toHaveBeenCalledTimes(0)

    scroller.scrollTop = 0
    await wait(100)
    await touch('touchStart', at())
    await touch('touchEnd')
    await vi.waitFor(() => expect(onClick).toHaveBeenCalledTimes(1))
    expect(onLongPress).toHaveBeenCalledTimes(0)
  })

  it('ends on a second finger', async () => {
    const { onLongPress, onPressEnd, at } = setup()
    await touch('touchStart', at())
    await touch('touchStart', at(), at(-60))
    await wait(700)
    expect(onPressEnd.mock.calls[0][0]).toMatchObject({ reason: 'multi-touch', held: false })
    expect(onLongPress).toHaveBeenCalledTimes(0)
    await touch('touchEnd')
  })
})
