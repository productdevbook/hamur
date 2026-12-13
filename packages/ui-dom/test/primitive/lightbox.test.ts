// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

async function loadLightbox() {
  const k = await loadKernel()
  const kernel = await import('@hamur/ui-core/primitive/index')
  const lightbox = await import('../../src/lightbox')
  return { ...k, kernel, ...lightbox }
}

const ITEMS = [
  { src: '/a.png', alt: 'A lake', width: 800, height: 600 },
  { src: '/b.png', alt: 'A hill', width: 600, height: 800 },
  { src: '/c.png', alt: 'A field', width: 800, height: 800 },
  { src: '/d.png', alt: 'A road', width: 800, height: 600 },
]

const click = (element: Element) =>
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }))
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, ...init }),
  )
const pointer = (
  target: Element,
  type: string,
  { x = 0, y = 0, id = 1, pointerType = 'touch', time = 0 } = {},
) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y })
  Object.defineProperties(event, {
    pointerId: { value: id },
    pointerType: { value: pointerType },
    timeStamp: { value: time },
  })
  target.dispatchEvent(event)
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('Lightbox through bindPart', () => {
  let s: Awaited<ReturnType<typeof loadLightbox>>
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    s = await loadLightbox()
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).reverse()) unmount()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (...args: Parameters<typeof mount>) => {
    const part = mount(...args)
    unmounts.push(part.unmount)
    return part
  }
  const setup = (options: Record<string, unknown> = {}) => {
    const instance = s.kernel.createInstance(s.lightboxPrimitive, {
      host: s.testHost.host(),
      options: { items: ITEMS, ...options } as never,
    })
    unmounts.push(() => instance.destroy())
    const triggers = ITEMS.map(
      (_, index) =>
        render(instance, 'trigger', {
          tag: 'button',
          props: { id: `trigger-${index}`, key: `trigger-${index}`, index },
        }).element,
    )
    const portal = render(instance, 'portal', { tag: 'div', props: { keepMounted: true } })
    const popup = render(instance, 'popup', {
      tag: 'div',
      props: { id: 'popup' },
      container: () => portal.element,
    }).element
    const inPopup = () => popup
    const next = render(instance, 'next', { tag: 'button', container: inPopup }).element
    const previous = render(instance, 'previous', { tag: 'button', container: inPopup }).element
    const zoomIn = render(instance, 'zoomIn', { tag: 'button', container: inPopup }).element
    const zoomOut = render(instance, 'zoomOut', { tag: 'button', container: inPopup }).element
    const viewport = render(instance, 'viewport', {
      tag: 'div',
      props: { id: 'viewport' },
      container: inPopup,
    }).element
    const slides = ITEMS.map(
      (_, index) =>
        render(instance, 'slide', {
          tag: 'div',
          props: { id: `slide-${index}`, index },
          container: () => viewport,
        }).element,
    )
    const images = ITEMS.map(
      (_, index) =>
        render(instance, 'image', {
          tag: 'img',
          props: { id: `image-${index}`, index },
          container: () => slides[index],
        }).element as HTMLImageElement,
    )
    instance.hydrated()
    return { instance, triggers, popup, next, previous, zoomIn, zoomOut, viewport, slides, images }
  }

  it('opens at the pressed Trigger index, with the trigger-press reason', () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const { instance, triggers } = setup({ onValueChange, onOpenChange })
    click(triggers[2])
    expect(instance.state.open).toBe(true)
    expect(instance.state.value).toBe(2)
    expect(onValueChange.mock.calls[0][0]).toBe(2)
    expect(onValueChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
  })

  it('writes the dialog attributes: modal, named by the label, described by the position twin', async () => {
    const { triggers, popup } = setup()
    click(triggers[1])
    await flush()
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-modal')).toBe('true')
    expect(popup.getAttribute('aria-label')).toBe('Image viewer')
    const twin = document.getElementById(popup.getAttribute('aria-describedby')!)
    expect(twin?.textContent).toBe('Image 2 of 4: A hill')
    expect(popup.querySelector('[role="status"]')).not.toBeNull()
  })

  it('makes every Slide but the current one inert and names it by its position', () => {
    const { triggers, slides } = setup()
    click(triggers[1])
    expect(slides.map((slide) => slide.hasAttribute('inert'))).toEqual([true, false, true, true])
    expect(slides[1].getAttribute('role')).toBe('group')
    expect(slides[1].getAttribute('aria-roledescription')).toBe('slide')
    expect(slides[1].getAttribute('aria-label')).toBe('2 of 4')
    expect(slides[1].getAttribute('data-current')).toBe('')
  })

  it('changes the item with the arrows, Home and End, and stops at the ends without loop', () => {
    const onValueChange = vi.fn()
    const { instance, triggers, popup, previous, next } = setup({ onValueChange })
    click(triggers[0])
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    key(popup, 'ArrowRight')
    expect(instance.state.value).toBe(1)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    key(popup, 'End')
    expect(instance.state.value).toBe(3)
    expect(next.getAttribute('aria-disabled')).toBe('true')
    key(popup, 'ArrowRight')
    expect(instance.state.value).toBe(3)
    key(popup, 'Home')
    expect(instance.state.value).toBe(0)
    key(popup, 'ArrowLeft')
    expect(instance.state.value).toBe(0)
  })

  it('goes round with loop', () => {
    const { instance, triggers, popup, previous } = setup({ loop: true })
    click(triggers[0])
    expect(previous.getAttribute('aria-disabled')).toBe('false')
    key(popup, 'ArrowLeft')
    expect(instance.state.value).toBe(3)
  })

  it('changes the item with Previous and Next, with their reasons', () => {
    const onValueChange = vi.fn()
    const { instance, triggers, next, previous } = setup({ onValueChange })
    click(triggers[1])
    click(next)
    expect(instance.state.value).toBe(2)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('next-press')
    click(previous)
    expect(instance.state.value).toBe(1)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('previous-press')
  })

  it('announces the item shown once per change', async () => {
    const { triggers, popup } = setup()
    click(triggers[0])
    await flush()
    key(popup, 'ArrowRight')
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 50))
    const status = popup.querySelector('[role="status"]')!
    expect(status.textContent).toContain('Image 2 of 4: A hill')
  })

  it('keeps the zoom buttons disabled until the current image has loaded', () => {
    const { instance, triggers, zoomIn, zoomOut, images, popup } = setup()
    click(triggers[0])
    expect(zoomIn.getAttribute('aria-disabled')).toBe('true')
    key(popup, '+')
    expect(instance.state.zoom).toBe(1)
    images[0].dispatchEvent(new Event('load'))
    expect(zoomIn.getAttribute('aria-disabled')).toBe('false')
    expect(zoomOut.getAttribute('aria-disabled')).toBe('true')
  })

  it('zooms with the buttons and the keys, and resets the zoom when the item changes', async () => {
    const onZoomChange = vi.fn()
    const { instance, triggers, zoomIn, zoomOut, images, popup, next } = setup({ onZoomChange })
    click(triggers[0])
    images[0].dispatchEvent(new Event('load'))
    click(zoomIn)
    expect(instance.state.zoom).toBe(1.5)
    expect(popup.getAttribute('data-zoomed')).toBe('')
    expect(zoomOut.getAttribute('aria-disabled')).toBe('false')
    key(popup, '=')
    expect(instance.state.zoom).toBe(2)
    expect(onZoomChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    key(popup, '0')
    expect(instance.state.zoom).toBe(1)
    click(zoomIn)
    expect(images[0].style.getPropertyValue('--lightbox-zoom')).toBe('1.5')
    click(next)
    await flush()
    expect(instance.state.value).toBe(1)
    expect(instance.state.zoom).toBe(1)
  })

  it('pans with the arrows while zoomed, and does not change the item', () => {
    const { instance, triggers, images, popup } = setup()
    click(triggers[0])
    images[0].dispatchEvent(new Event('load'))
    key(popup, '+')
    key(popup, 'ArrowRight')
    expect(instance.state.value).toBe(0)
  })

  it('changes the item with a swipe past the threshold, and settles back under it', () => {
    const onValueChange = vi.fn()
    const { instance, triggers, viewport } = setup({ onValueChange })
    click(triggers[1])
    pointer(viewport, 'pointerdown', { x: 200, y: 100, time: 0 })
    pointer(viewport, 'pointermove', { x: 180, y: 100, time: 100 })
    expect(instance.state.gesture).toBe('swipe')
    pointer(viewport, 'pointerup', { x: 190, y: 100, time: 400 })
    expect(instance.state.value).toBe(1)
    expect(instance.state.gesture).toBe('none')
    pointer(viewport, 'pointerdown', { x: 200, y: 100, time: 1000 })
    pointer(viewport, 'pointermove', { x: 150, y: 100, time: 1100 })
    pointer(viewport, 'pointermove', { x: 100, y: 100, time: 1200 })
    pointer(viewport, 'pointerup', { x: 100, y: 100, time: 1300 })
    expect(instance.state.value).toBe(2)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('swipe')
  })

  it('closes with a swipe down at fit', () => {
    const onOpenChange = vi.fn()
    const { instance, triggers, viewport } = setup({ onOpenChange })
    click(triggers[0])
    pointer(viewport, 'pointerdown', { x: 100, y: 100, time: 0 })
    pointer(viewport, 'pointermove', { x: 100, y: 150, time: 50 })
    expect(instance.state.gesture).toBe('dismiss')
    pointer(viewport, 'pointermove', { x: 100, y: 260, time: 100 })
    pointer(viewport, 'pointerup', { x: 100, y: 260, time: 120 })
    expect(instance.state.open).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('swipe')
  })

  it('does not close with a swipe down while swipeToClose is off', () => {
    const { instance, triggers, viewport } = setup({ swipeToClose: false })
    click(triggers[0])
    pointer(viewport, 'pointerdown', { x: 100, y: 100, time: 0 })
    pointer(viewport, 'pointermove', { x: 100, y: 260, time: 100 })
    pointer(viewport, 'pointerup', { x: 100, y: 260, time: 120 })
    expect(instance.state.open).toBe(true)
  })

  it('closes on a click on the Viewport outside the image, unless disablePointerDismissal', () => {
    const { instance, triggers, viewport } = setup()
    click(triggers[0])
    click(viewport)
    expect(instance.state.open).toBe(false)
    const other = setup({ disablePointerDismissal: true })
    click(other.triggers[0])
    click(other.viewport)
    expect(other.instance.state.open).toBe(true)
  })

  it('opens at the payload of a handle', () => {
    const handle = s.createLightboxHandle()
    const { instance } = setup({ handle })
    unmounts.push(handle.attach(instance))
    handle.openWithPayload(3)
    expect(instance.state.open).toBe(true)
    expect(instance.state.value).toBe(3)
  })

  it('pauses the media of a slide that stops being current', async () => {
    const { triggers, popup, slides } = setup()
    click(triggers[0])
    const video = document.createElement('video')
    const pause = vi.fn()
    Object.defineProperty(video, 'paused', { value: false })
    video.pause = pause
    slides[0].append(video)
    key(popup, 'ArrowRight')
    await flush()
    expect(pause).toHaveBeenCalled()
  })

  it('writes the window of items around the current one', () => {
    const view = { value: 0 } as never
    expect(s.getLightboxRenderedItems(view, { items: ITEMS, preload: 1, loop: false } as never)).toBe('0,1')
    expect(s.getLightboxRenderedItems(view, { items: ITEMS, preload: 1, loop: true } as never)).toBe('3,0,1')
    expect(s.parseLightboxRenderedItems('3,0,1')).toEqual([3, 0, 1])
  })
})
