import { mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ScrollAreaFixture from './fixtures/ScrollAreaFixture.svelte'

const isJSDOM = /jsdom/.test(window.navigator.userAgent)

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(ScrollAreaFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  const query = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  return { container, get, query }
}

function pointer(type: string, init: PointerEventInit = {}) {
  const PointerEventCtor = window.PointerEvent ?? window.MouseEvent
  return new PointerEventCtor(type, { bubbles: true, cancelable: true, ...init })
}

describe('Svelte ScrollArea', () => {
  it('renders the parts with their roles and ids', async () => {
    const { get } = await render()
    expect(get('root').getAttribute('role')).toBe('presentation')
    expect(get('content').getAttribute('role')).toBe('presentation')
    expect(get('vertical').getAttribute('aria-hidden')).toBe('true')
    expect(get('vertical').getAttribute('data-orientation')).toBe('vertical')
    expect(get('thumb-x').getAttribute('data-orientation')).toBe('horizontal')
    const rootId = get('viewport').getAttribute('data-id')!.replace('-viewport', '')
    expect(get('vertical').getAttribute('data-id')).toBe(`${rootId}-scrollbar`)
    expect(get('viewport').style.overflow).toBe('scroll')
    expect(get('viewport').classList.contains('base-ui-disable-scrollbar')).toBe(true)
  })

  it('renders the inline style that hides native scrollbars, with the CSP nonce', async () => {
    const { container } = await render({ nonce: 'test-nonce' })
    const style = container.querySelector('style')!
    expect(style.getAttribute('nonce')).toBe('test-nonce')
    expect(style.textContent).toContain('base-ui-disable-scrollbar')
  })

  it('renders no style element when the CSP provider disables them', async () => {
    const { container } = await render({ disableStyleElements: true })
    expect(container.querySelector('style')).toBe(null)
  })

  it('enters the hover state on pointer movement, and leaves it on pointerout', async () => {
    const { get } = await render()
    const root = get('root')
    // A viewport hovered by the pointer that was there before mounting is synced on mount.
    root.dispatchEvent(pointer('pointerout', { pointerType: 'mouse' }))
    await flush()
    expect(get('vertical').hasAttribute('data-hovering')).toBe(false)

    get('viewport').dispatchEvent(pointer('pointermove', { pointerType: 'mouse' }))
    await flush()
    expect(get('vertical').hasAttribute('data-hovering')).toBe(true)

    root.dispatchEvent(pointer('pointerout', { pointerType: 'mouse' }))
    await flush()
    expect(get('vertical').hasAttribute('data-hovering')).toBe(false)
  })

  it('does not enter the hover state for touch pointers', async () => {
    const { get } = await render()
    get('root').dispatchEvent(pointer('pointerout', { pointerType: 'mouse' }))
    get('viewport').dispatchEvent(pointer('pointermove', { pointerType: 'touch' }))
    await flush()
    expect(get('vertical').hasAttribute('data-hovering')).toBe(false)
  })

  it('marks the scroll area as scrolling while the viewport scrolls', async () => {
    const { get } = await render()
    const viewport = get('viewport')
    // A scroll after a user interaction is the user's; before one it is programmatic.
    viewport.dispatchEvent(new Event('wheel', { bubbles: true }))
    viewport.scrollTop = 40
    viewport.dispatchEvent(new Event('scroll', { bubbles: true }))
    await flush()
    // jsdom has no layout, so the viewport cannot scroll: only a browser reports a position.
    if (!isJSDOM) {
      expect(get('root').hasAttribute('data-scrolling')).toBe(true)
      expect(get('vertical').hasAttribute('data-scrolling')).toBe(true)
      expect(get('horizontal').hasAttribute('data-scrolling')).toBe(false)
    }
  })

  it('does not scroll the viewport when the real thumb is pressed', async () => {
    const { get } = await render()
    const viewport = get('viewport')
    const thumb = get('thumb-y')
    const setPointerCapture = vi.fn()
    thumb.setPointerCapture = setPointerCapture
    thumb.hasPointerCapture = () => true
    thumb.releasePointerCapture = vi.fn()
    thumb.dispatchEvent(pointer('pointerdown', { button: 0, pointerId: 1, clientY: 160 }))
    await flush()
    expect(viewport.scrollTop).toBe(0)
    expect(setPointerCapture).toHaveBeenCalledWith(1)
    thumb.dispatchEvent(pointer('pointerup', { button: 0, pointerId: 1 }))
  })

  it('drops a scrollbar without overflow unless keepMounted', async () => {
    const { query } = await render({ keepMounted: false })
    if (isJSDOM) {
      // jsdom has no layout: the viewport measures as not scrollable, so no scrollbar stays.
      expect(query('vertical')).toBe(null)
      expect(query('horizontal')).toBe(null)
      expect(query('corner')).toBe(null)
    } else {
      expect(query('vertical')).not.toBe(null)
    }
  })

  it('keeps the scrollbars and hides the corner with keepMounted when nothing overflows', async () => {
    const { get, query } = await render({ keepMounted: true })
    expect(get('vertical')).toBeTruthy()
    expect(get('horizontal')).toBeTruthy()
    if (isJSDOM) {
      expect(query('corner')).toBe(null)
    }
  })

  it('reports the overflow state through data attributes in a browser', async () => {
    if (isJSDOM) {
      return
    }
    const { get } = await render()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(get('root').hasAttribute('data-has-overflow-x')).toBe(true)
    expect(get('root').hasAttribute('data-has-overflow-y')).toBe(true)
    expect(get('root').hasAttribute('data-overflow-y-end')).toBe(true)
    expect(get('root').hasAttribute('data-overflow-y-start')).toBe(false)
    expect(get('viewport').getAttribute('tabindex')).toBe('0')
    expect(get('corner')).toBeTruthy()
  })
})
