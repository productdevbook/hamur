import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderSwipeActions } from './swipe-actions-fixture'

interface Session {
  send(method: string, params: object): Promise<unknown>
}

const STYLE = `
  body { margin: 0 }
  [data-slot='swipe-actions'] { position: relative; overflow: clip; width: 300px; height: 60px }
  [data-slot='swipe-actions-content'] {
    position: relative; z-index: 1; height: 60px; background: white;
    translate: var(--swipe-actions-offset, 0) 0;
  }
  [data-slot='swipe-actions-content'] a { display: inline-block; width: 160px; height: 60px }
  [data-slot='swipe-actions-actions'] { position: absolute; inset-block: 0; display: flex }
  [data-slot='swipe-actions-actions'][data-side='start'] { inset-inline-start: 0 }
  [data-slot='swipe-actions-actions'][data-side='end'] { inset-inline-end: 0 }
  [data-slot='swipe-actions-action'] { width: 60px; border: 0; padding: 0 }
`

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

const isBrowser = typeof document !== 'undefined'
// Chromium only: the input is sent through its debugging protocol, as real touches and presses.
const isChromium = isBrowser && /Chrome\//.test(navigator.userAgent)

/** Renders laid out rows above a tall page, and removes them after each test. */
function useRows() {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/swipe-actions')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/swipe-actions')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    window.getSelection()!.removeAllRanges()
    document.body.innerHTML = ''
    window.scrollTo(0, 0)
  })

  const render = (given: Parameters<typeof renderSwipeActions>[2] = {}) => {
    const style = document.createElement('style')
    style.textContent = STYLE
    document.body.append(style)
    const row = renderSwipeActions(k, module.swipeActionsPrimitive, given)
    cleanups.push(row.unmount)
    const tall = document.createElement('div')
    tall.style.height = '3000px'
    document.body.append(tall)
    const clicks = vi.fn((event: Event) => event.preventDefault())
    row.link.addEventListener('click', clicks)
    return { ...row, clicks }
  }
  return { cleanups, render }
}

describe.skipIf(!isChromium)('SwipeActions with real input', () => {
  const { cleanups, render } = useRows()
  let session: Session
  beforeAll(async () => {
    const browser = await import('vitest/browser')
    session = browser.cdp() as unknown as Session
  })

  const inPage = (x: number, y: number) => {
    const box = window.frameElement?.getBoundingClientRect()
    return { x: x + (box?.left ?? 0), y: y + (box?.top ?? 0) }
  }
  const touch = (type: string, points: { x: number; y: number }[]) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  /** A finger that goes from `from` through each of `by`, one frame apart. */
  const touchDrag = async (from: [number, number], by: [number, number][]) => {
    await touch('touchStart', [inPage(...from)])
    for (const [x, y] of by) {
      await touch('touchMove', [inPage(from[0] + x, from[1] + y)])
      await frame()
    }
    await touch('touchEnd', [])
    await frame()
  }
  const mouse = (type: string, x: number, y: number, buttons: number) =>
    session.send('Input.dispatchMouseEvent', {
      type,
      ...inPage(x, y),
      buttons,
      button: type === 'mouseMoved' ? 'none' : 'left',
      clickCount: type === 'mouseMoved' ? 0 : 1,
    })
  const mouseDrag = async (from: [number, number], xs: number[]) => {
    await mouse('mouseMoved', ...from, 0)
    await mouse('mousePressed', ...from, 1)
    for (const x of xs) {
      await mouse('mouseMoved', from[0] + x, from[1], 1)
      await frame()
    }
    await mouse('mouseReleased', from[0] + (xs.at(-1) ?? 0), from[1], 0)
    await frame()
  }

  it('gets every sideways move of a finger, and follows no link', async () => {
    const row = render()
    const canceled = vi.fn()
    document.addEventListener('pointercancel', canceled)
    cleanups.push(() => document.removeEventListener('pointercancel', canceled))
    await touchDrag(
      [150, 30],
      [
        [-12, 1],
        [-30, 2],
        [-60, 4],
        [-90, 4],
      ],
    )
    expect(canceled).not.toHaveBeenCalled()
    expect(row.openSide()).toBe('end')
    expect(row.content.getBoundingClientRect().left).toBe(-120)
    expect(window.scrollY).toBe(0)
    expect(row.clicks).not.toHaveBeenCalled()
  })

  it('leaves a vertical move with a sideways drift to the scroll', async () => {
    const row = render()
    await touchDrag(
      [150, 50],
      [
        [-3, -14],
        [-8, -30],
        [-12, -45],
      ],
    )
    await vi.waitFor(() => expect(window.scrollY).toBeGreaterThan(0))
    expect(row.root.dataset.swiping).toBe(undefined)
    expect(row.openSide()).toBe(null)
  })

  it('keeps a tap on the link, and closes an open row with one', async () => {
    const row = render()
    await touchDrag([60, 30], [])
    await vi.waitFor(() => expect(row.clicks).toHaveBeenCalledTimes(1))
    row.instance.api.actions.open('start')
    await touchDrag([100, 30], [])
    await vi.waitFor(() => expect(row.openSide()).toBe(null))
    expect(row.clicks).toHaveBeenCalledTimes(1)
  })

  it('swipes with a mouse from a link, which gets no click', async () => {
    const row = render()
    await mouseDrag([120, 30], [-4, -10, -40, -90])
    expect(row.openSide()).toBe('end')
    expect(row.clicks).not.toHaveBeenCalled()
    await mouseDrag([20, 30], [])
    expect(row.openSide()).toBe(null)
    expect(row.clicks).not.toHaveBeenCalled()
    await mouseDrag([60, 30], [0])
    expect(row.clicks).toHaveBeenCalledTimes(1)
  })

  it('selects no text of the Content while a mouse swipes it', async () => {
    const row = render()
    const text = document.createElement('span')
    text.textContent = 'A long line of text'
    text.style.cssText = 'position:absolute;left:170px;top:20px'
    row.content.prepend(text)
    await mouseDrag([250, 28], [-4, -10, -40, -80])
    expect(row.openSide()).toBe('end')
    expect(window.getSelection()!.toString()).toBe('')
  })

  it('swipes while text outside of the row is selected, not over its own', async () => {
    const row = render()
    const outside = document.createElement('p')
    outside.textContent = 'Outside'
    document.body.append(outside)
    window.getSelection()!.selectAllChildren(row.link)
    await touchDrag(
      [150, 30],
      [
        [-20, 0],
        [-90, 0],
      ],
    )
    expect(row.openSide()).toBe(null)
    window.getSelection()!.selectAllChildren(outside)
    await touchDrag(
      [150, 30],
      [
        [-20, 0],
        [-90, 0],
      ],
    )
    expect(row.openSide()).toBe('end')
  })

  it('does not swipe what scrolls sideways itself', async () => {
    const row = render()
    const scroller = document.createElement('div')
    scroller.style.cssText = 'position:absolute;inset:0;overflow-x:auto'
    scroller.innerHTML = '<div style="width:900px;height:20px"></div>'
    row.content.append(scroller)
    await mouseDrag([150, 10], [-10, -40, -90])
    expect(row.openSide()).toBe(null)
    scroller.style.overflowX = 'visible'
    await mouseDrag([150, 10], [-10, -40, -90])
    expect(row.openSide()).toBe('end')
  })

  it('runs no full swipe once a second finger is down, on the row or on another', async () => {
    const onClick = vi.fn()
    const row = render({ remove: { fullSwipe: true, onClick } })
    const other = render()
    const down = inPage(290, 30)
    const at = (x: number) => ({ ...inPage(290 + x, 30), id: 0 })
    const second = (x: number) => ({ ...inPage(250 + x, 90), id: 1 })
    await touch('touchStart', [{ ...down, id: 0 }])
    for (const x of [-20, -120, -230]) {
      await touch('touchMove', [at(x)])
      await frame()
    }
    expect(row.root.dataset.fullSwipe).toBe('end')
    await touch('touchStart', [at(-230), second(0)])
    for (const x of [-20, -90]) {
      await touch('touchMove', [at(-230), second(x)])
      await frame()
    }
    expect(row.root.dataset.fullSwipe).toBe(undefined)
    expect(other.root.dataset.swiping).toBe(undefined)
    await touch('touchEnd', [])
    await frame()
    expect(onClick).not.toHaveBeenCalled()
    expect(other.openSide()).toBe(null)
  })
})

describe.skipIf(!isBrowser)('SwipeActions with the keyboard', () => {
  const { render } = useRows()
  let browser: typeof import('vitest/browser')
  beforeAll(async () => {
    browser = await import('vitest/browser')
  })
  const isSeen = (element: Element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    return document.elementFromPoint(left + width / 2, top + height / 2) === element
  }

  it('shows the Trigger that Tab reaches from an action of the other side', async () => {
    const row = render()
    row.link.tabIndex = -1
    row.input.disabled = true
    row.trigger.style.cssText = 'position:absolute;right:0;top:0;width:60px;height:60px'
    row.pin!.focus()
    expect(row.content.getBoundingClientRect().left).toBe(60)
    expect(isSeen(row.trigger)).toBe(false)
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(row.trigger)
    expect(isSeen(row.trigger)).toBe(true)
  })

  it('never stops Tab on an action the app keeps covered, in either direction', async () => {
    const row = render({ options: { openSide: null } })
    const after = document.createElement('button')
    after.textContent = 'After'
    row.root.after(after)
    row.trigger.focus()
    await browser.userEvent.keyboard('{Tab}')
    await vi.waitFor(() => expect(document.activeElement).toBe(after))
    await browser.userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    await vi.waitFor(() => expect(document.activeElement).toBe(row.trigger))
    expect(row.openSide()).toBe(null)
  })

  it('leaves one row open as Tab goes from an open row to the next', async () => {
    const first = render({ options: { defaultOpenSide: 'end' } })
    const second = render({ trigger: null })
    second.link.tabIndex = -1
    second.input.disabled = true
    second.pin!.focus()
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(second.archive)
    expect(isSeen(second.archive)).toBe(true)
    expect(first.openSide()).toBe(null)
  })

  it('uncovers the action that Tab focuses, without scrolling the row', async () => {
    const row = render({ start: false })
    row.trigger.focus()
    const { left, top, width, height } = row.archive.getBoundingClientRect()
    const hit = () => document.elementFromPoint(left + width / 2, top + height / 2)
    expect(row.content.contains(hit())).toBe(true)
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(row.archive)
    expect(hit()).toBe(row.archive)
    expect(row.root.scrollLeft).toBe(0)
  })

  it('runs a covered action clicked by assistive technology', () => {
    const onClick = vi.fn()
    const row = render({ archive: { onClick } })
    row.archive.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
