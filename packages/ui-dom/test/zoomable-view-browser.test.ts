import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderZoomableView } from './zoomable-view-fixture'

const CSS = `
  body { margin: 0; height: 3000px; }
  .viewport { width: 300px; height: 200px; overflow: hidden; display: grid; place-items: center; }
  .content {
    width: 100%; height: 200px;
    transform: translate(var(--zoomable-view-pan-x), var(--zoomable-view-pan-y))
      scale(var(--zoomable-view-zoom));
  }
`

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
const picture = (width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
  )}`

type Point = { x: number; y: number }
type Session = { send(method: string, params?: object): Promise<unknown> }

describe.skipIf(typeof document === 'undefined')('ZoomableView in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/zoomable-view')
  let bindPart: typeof import('../src/primitive').bindPart
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []

  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/zoomable-view')
    bindPart = (await import('../src/primitive')).bindPart
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    window.scrollTo(0, 0)
  })

  const render = (options: Record<string, unknown> = {}, content?: Element) => {
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.append(style)
    const view = renderZoomableView(k, module.zoomableViewPrimitive, bindPart, {
      options,
      ...(content && { content }),
    })
    cleanups.push(() => style.remove(), view.unmount)
    return view
  }

  /** The visible part of the content's edges, from the box's. */
  const edges = (view: ReturnType<typeof render>) => {
    const box = view.viewport.getBoundingClientRect()
    const rect = view.content.getBoundingClientRect()
    return {
      left: Math.round(rect.left - box.left),
      right: Math.round(rect.right - box.right),
      top: Math.round(rect.top - box.top),
      bottom: Math.round(rect.bottom - box.bottom),
    }
  }

  // Without a document the parent skips it: Vitest does not count the tests of a skip in a skip.
  describe.skipIf(typeof document !== 'undefined' && !/Chrome/.test(navigator.userAgent))(
    'with real touches and a real wheel',
    () => {
      /** Where the page of the tests is in the browser's window. */
      const inWindow = ({ x, y }: Point): Point => {
        const element = window.frameElement
        if (!element) return { x, y }
        const rect = element.getBoundingClientRect()
        const scale = rect.width / window.innerWidth
        return { x: rect.left + x * scale, y: rect.top + y * scale }
      }
      const touch = async (type: string, points: Point[]) => {
        await (browser.cdp() as unknown as Session).send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points.map((point, id) => ({ ...inWindow(point), id })),
        })
        await frame()
      }
      const drag = async (from: Point, to: Point) => {
        await touch('touchStart', [from])
        for (let step = 1; step <= 8; step += 1) {
          const part = step / 8
          await touch('touchMove', [
            { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part },
          ])
        }
        await touch('touchEnd', [])
        await frame()
      }
      const pinch = async (apart: number) => {
        await touch('touchStart', [{ x: 125, y: 100 }])
        await touch('touchStart', [
          { x: 125, y: 100 },
          { x: 175, y: 100 },
        ])
        for (let step = 1; step <= 8; step += 1) {
          const by = (apart * step) / 8
          await touch('touchMove', [
            { x: 125 - by, y: 100 },
            { x: 175 + by, y: 100 },
          ])
        }
        await touch('touchEnd', [])
      }
      const cancels = () => {
        const canceled = vi.fn()
        document.addEventListener('pointercancel', canceled)
        cleanups.push(() => document.removeEventListener('pointercancel', canceled))
        return canceled
      }

      it('one finger scrolls the page over a fitted content', async () => {
        const view = render()
        const canceled = cancels()
        await drag({ x: 150, y: 180 }, { x: 150, y: 20 })
        await expect.poll(() => window.scrollY).toBeGreaterThan(50)
        expect(canceled).toHaveBeenCalled()
        expect(view.offset()).toEqual({ x: 0, y: 0 })
      })

      it('gives the finger back to the page when it stops taking it', async () => {
        const view = render({ defaultZoom: 2 })
        const lost = vi.fn()
        view.viewport.addEventListener('lostpointercapture', lost)
        await touch('touchStart', [{ x: 150, y: 150 }])
        await touch('touchMove', [{ x: 150, y: 130 }])
        await touch('touchMove', [{ x: 150, y: 120 }])
        expect(view.root.hasAttribute('data-panning')).toBe(true)
        lost.mockClear()
        view.update({ disabled: true })
        await touch('touchMove', [{ x: 150, y: 110 }])
        expect(lost).toHaveBeenCalledTimes(1)
        expect(view.offset().y).toBe(-30)
        await touch('touchEnd', [])
      })

      it('ends the pan when another element takes the finger', async () => {
        const view = render({ defaultZoom: 2 })
        let id = 0
        view.viewport.addEventListener('pointerdown', (event) => {
          id = event.pointerId
        })
        await touch('touchStart', [{ x: 150, y: 150 }])
        await touch('touchMove', [{ x: 150, y: 130 }])
        await touch('touchMove', [{ x: 150, y: 120 }])
        expect(view.root.hasAttribute('data-panning')).toBe(true)
        view.content.setPointerCapture(id)
        await touch('touchMove', [{ x: 150, y: 110 }])
        expect(view.root.hasAttribute('data-panning')).toBe(false)
        await touch('touchMove', [{ x: 150, y: 100 }])
        expect(view.offset().y).toBe(-30)
        await touch('touchEnd', [])
      })

      it('one finger pans a zoomed content, and the page stays', async () => {
        const view = render({ defaultZoom: 2 })
        const canceled = cancels()
        await drag({ x: 150, y: 180 }, { x: 150, y: 120 })
        expect(view.offset()).toEqual({ x: 0, y: -60 })
        expect(window.scrollY).toBe(0)
        expect(canceled).not.toHaveBeenCalled()
      })

      it("a pinch at fit is the component's, and the page stays", async () => {
        const view = render()
        const canceled = cancels()
        await pinch(50)
        expect(view.zoom()).toBeCloseTo(3)
        expect(canceled).not.toHaveBeenCalled()
        expect(window.scrollY).toBe(0)
        expect(window.top!.visualViewport!.scale).toBe(1)
      })

      it("a pinch without pinchZoom is the browser's", async () => {
        const view = render({ pinchZoom: false })
        expect(getComputedStyle(view.viewport).touchAction).toBe('manipulation')
        const canceled = cancels()
        await pinch(50)
        expect(view.zoom()).toBe(1)
        expect(canceled).toHaveBeenCalled()
      })

      it('the wheel scrolls the page at fit, pans while zoomed, and scrolls at an edge', async () => {
        const view = render()
        const turn = async (deltaY: number) => {
          await (browser.cdp() as unknown as Session).send('Input.dispatchMouseEvent', {
            type: 'mouseWheel',
            ...inWindow({ x: 150, y: 50 }),
            deltaX: 0,
            deltaY,
          })
          await new Promise((resolve) => setTimeout(resolve, 300))
        }
        await turn(40)
        await expect.poll(() => window.scrollY).toBeGreaterThan(0)
        window.scrollTo(0, 0)
        view.zoomIn.click()
        view.zoomIn.click()
        await turn(20)
        expect(view.offset().y).toBeLessThan(0)
        expect(view.offset().y).toBeGreaterThan(-100)
        await turn(400)
        expect(view.offset().y).toBe(-100)
        expect(window.scrollY).toBe(0)
        await turn(40)
        await expect.poll(() => window.scrollY).toBeGreaterThan(0)
        expect(view.offset().y).toBe(-100)
      })

      it('the wheel scrolls a field inside the content, not the content', async () => {
        const content = document.createElement('div')
        const field = document.createElement('textarea')
        field.style.cssText = 'display: block; margin: 60px; width: 180px; height: 80px'
        field.value = 'line\n'.repeat(60)
        content.append(field)
        const view = render({ defaultZoom: 2 }, content)
        const { x, y } = inWindow({ x: 150, y: 100 })
        await (browser.cdp() as unknown as Session).send('Input.dispatchMouseEvent', {
          type: 'mouseWheel',
          x,
          y,
          deltaX: 0,
          deltaY: 40,
        })
        await expect.poll(() => field.scrollTop).toBeGreaterThan(0)
        expect(view.offset()).toEqual({ x: 0, y: 0 })
      })
    },
  )

  it('zooms and drags in the px of a box an ancestor scales', () => {
    const view = render()
    view.root.style.cssText = 'transform: scale(0.5); transform-origin: 0 0'
    const at = (type: string, x: number, buttons = 1) =>
      view.viewport.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          clientX: x,
          clientY: 50,
          pointerType: 'mouse',
          buttons,
        }),
      )
    const dblclick = (clientX: number) =>
      view.viewport.dispatchEvent(
        new MouseEvent('dblclick', { bubbles: true, clientX, clientY: 50 }),
      )
    dblclick(75)
    expect(view.zoom()).toBe(2)
    expect(view.offset()).toEqual({ x: 0, y: 0 })
    at('pointerdown', 75)
    at('pointermove', 95)
    at('pointerup', 95, 0)
    expect(view.offset()).toEqual({ x: 40, y: 0 })
    expect(edges(view).left).toBe(-55)
  })

  it('settles the sizes of an image that is as wide as they say', async () => {
    const image = document.createElement('img')
    image.srcset = `${picture(300, 200)} 300w, ${picture(3000, 2000)} 3000w`
    image.sizes = '300px'
    image.width = 300
    image.height = 200
    await image.decode()
    const view = render({}, image)
    const sheet = document.createElement('style')
    sheet.textContent = '.content { width: auto; height: auto }'
    document.head.append(sheet)
    cleanups.push(() => sheet.remove())
    expect(image.offsetWidth).toBe(300)
    view.zoomIn.click()
    view.zoomIn.click()
    await expect.poll(() => image.offsetWidth).toBe(600)
    for (let count = 0; count < 20; count += 1) await frame()
    expect(image.sizes).toBe('600px')
  })

  it('keeps the edges of a zoomed content outside the box', () => {
    const view = render({ defaultZoom: 2 })
    expect(edges(view)).toEqual({ left: -150, right: 150, top: -100, bottom: 100 })
    for (let count = 0; count < 5; count += 1) {
      view.pan.left.click()
      view.pan.up.click()
    }
    expect(edges(view)).toEqual({ left: 0, right: 300, top: 0, bottom: 200 })
    for (let count = 0; count < 9; count += 1) {
      view.pan.right.click()
      view.pan.down.click()
    }
    expect(edges(view)).toEqual({ left: -300, right: 0, top: -200, bottom: 0 })
  })

  it('reads the layout, not a transform on its way', () => {
    const view = render()
    const sheet = document.createElement('style')
    sheet.textContent = '.content { transition: transform 10s linear }'
    document.head.append(sheet)
    cleanups.push(() => sheet.remove())
    void view.content.offsetWidth
    view.zoomIn.click()
    view.zoomIn.click()
    for (let count = 0; count < 5; count += 1) view.pan.left.click()
    expect(view.offset()).toEqual({ x: 150, y: 0 })
  })

  it('counts a content that is laid out at the start, in a positioned box or not', () => {
    for (const position of ['static', 'relative']) {
      const content = document.createElement('div')
      const view = render({ defaultZoom: 4 }, content)
      const sheet = document.createElement('style')
      sheet.textContent = `
        .root { padding: 17px }
        .viewport { position: ${position}; border: 5px solid; place-items: start; }
        .content { width: 100px; height: 100px; }
      `
      document.head.append(sheet)
      const inner = () => {
        const box = view.viewport.getBoundingClientRect()
        const rect = content.getBoundingClientRect()
        return {
          left: Math.round(rect.left - box.left - 5),
          right: Math.round(rect.right - box.right + 5),
        }
      }
      for (let count = 0; count < 9; count += 1) view.pan.left.click()
      expect(inner().left).toBe(0)
      for (let count = 0; count < 9; count += 1) view.pan.right.click()
      expect(inner().right).toBe(0)
      sheet.remove()
      cleanups.pop()!()
      cleanups.pop()!()
    }
  })

  it('leaves out the empty bands of a letterboxed image', async () => {
    const image = document.createElement('img')
    image.src = picture(200, 400)
    await image.decode()
    const view = render({ defaultZoom: 2 }, image)
    const sheet = document.createElement('style')
    sheet.textContent = '.content { object-fit: contain }'
    document.head.append(sheet)
    cleanups.push(() => sheet.remove())
    await expect.poll(() => view.pan.left.getAttribute('aria-disabled')).toBe('false')
    view.pan.left.click()
    expect(view.offset()).toEqual({ x: 0, y: 0 })
    view.pan.down.click()
    expect(view.offset()).toEqual({ x: 0, y: -50 })
    expect(view.pan.left.getAttribute('aria-disabled')).toBe('true')
    expect(view.pan.down.getAttribute('aria-disabled')).toBe('false')
  })

  it("drags a zoomed image with the mouse, not the browser's copy of it", async () => {
    const image = document.createElement('img')
    image.src = picture(300, 200)
    await image.decode()
    const view = render({ defaultZoom: 2 }, image)
    const start = vi.fn()
    document.addEventListener('dragstart', start)
    cleanups.push(() => document.removeEventListener('dragstart', start))
    await browser.userEvent.dragAndDrop(view.viewport, view.viewport, {
      sourcePosition: { x: 50, y: 20 },
      targetPosition: { x: 90, y: 50 },
      steps: 6,
    } as object)
    expect(view.offset().x).toBeGreaterThan(0)
    expect(start.mock.calls.every(([event]) => event.defaultPrevented)).toBe(true)
  })

  it('zooms with a real double click, about the pointer', async () => {
    const view = render()
    await browser.userEvent.dblClick(view.viewport, { position: { x: 225, y: 100 } })
    expect(view.zoom()).toBe(2)
    expect(view.offset()).toEqual({ x: -75, y: 0 })
    expect(document.activeElement).toBe(view.viewport)
    expect(getSelection()!.toString()).toBe('')
  })

  it('keeps focus on a button that ran out', async () => {
    const view = render({ maxZoom: 1.5 })
    await browser.userEvent.click(view.zoomIn)
    expect(view.zoomIn.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(view.zoomIn)
  })
})
