// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { carouselControls, type CarouselControlsApi } from '../src/carousel-controls'

const options = {
  root: '[data-slot="carousel"]',
  previous: '[data-slot="carousel-previous"]',
  next: '[data-slot="carousel-next"]',
}

const carousel = (inner = '') => `
  <div data-slot="carousel">
    <div data-slot="carousel-content"><div>${inner}</div></div>
    <button data-slot="carousel-previous"><span>Previous</span></button>
    <button data-slot="carousel-next">Next</button>
  </div>`

/** A fake Embla over `snaps` snaps, starting at `index`, with Embla's `on`/`off` events. */
function fakeApi(viewport: HTMLElement, snaps: number, index = 0) {
  const listeners = new Map<string, Set<() => void>>()
  const emit = (event: string) => listeners.get(event)?.forEach((callback) => callback())
  const api = {
    index,
    rootNode: () => viewport,
    canScrollPrev: () => api.index > 0,
    canScrollNext: () => api.index < snaps - 1,
    scrollPrev: vi.fn(() => {
      if (api.canScrollPrev()) {
        api.index -= 1
        emit('select')
      }
    }),
    scrollNext: vi.fn(() => {
      if (api.canScrollNext()) {
        api.index += 1
        emit('select')
      }
    }),
    on: (event: string, callback: () => void) => {
      listeners.set(event, (listeners.get(event) ?? new Set()).add(callback))
    },
    off: (event: string, callback: () => void) => {
      listeners.get(event)?.delete(callback)
    },
    emit,
    listenerCount: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
  }
  return api satisfies CarouselControlsApi
}

function setup(snaps = 3, index = 0) {
  document.body.innerHTML = carousel()
  const viewport = document.querySelector<HTMLElement>('[data-slot="carousel-content"]')!
  const api = fakeApi(viewport, snaps, index)
  const plugin = carouselControls(options)
  plugin.init(api)
  const previous = document.querySelector<HTMLButtonElement>('[data-slot="carousel-previous"]')!
  const next = document.querySelector<HTMLButtonElement>('[data-slot="carousel-next"]')!
  const root = document.querySelector<HTMLElement>('[data-slot="carousel"]')!
  return { api, plugin, previous, next, root }
}

const key = (target: Element, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))

afterEach(() => {
  document.body.replaceChildren()
})

describe('carouselControls', () => {
  it('is an Embla plugin whose options compare equal across instances', () => {
    expect(carouselControls(options)).toMatchObject({ name: 'carouselControls', options: {} })
  })

  it('disables the previous control at the first snap and the next one at the last', () => {
    const { previous, next } = setup(3, 0)
    expect(previous.disabled).toBe(true)
    expect(next.disabled).toBe(false)
  })

  it('reads the state again on select', () => {
    const { api, previous, next } = setup(2, 0)
    expect(previous.disabled).toBe(true)
    api.index = 1
    api.emit('select')
    expect(previous.disabled).toBe(false)
    expect(next.disabled).toBe(true)
  })

  it('reads the state again on reInit', () => {
    const { api, previous } = setup(2, 0)
    api.index = 1
    api.emit('reInit')
    expect(previous.disabled).toBe(false)
  })

  it('scrolls to the next and previous snap on a click on a control or inside it', () => {
    const { api, previous, next } = setup(3, 0)
    next.click()
    expect(api.scrollNext).toHaveBeenCalledTimes(1)
    expect(api.index).toBe(1)
    previous.querySelector('span')!.click()
    expect(api.scrollPrev).toHaveBeenCalledTimes(1)
    expect(api.index).toBe(0)
  })

  it('ignores a click elsewhere in the root', () => {
    const { api, root } = setup(3, 1)
    root.querySelector<HTMLElement>('[data-slot="carousel-content"]')!.click()
    expect(api.scrollNext).not.toHaveBeenCalled()
    expect(api.scrollPrev).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'ArrowRight', scroll: 'scrollNext' as const, index: 2 },
    { name: 'ArrowLeft', scroll: 'scrollPrev' as const, index: 0 },
  ])('$name inside the root calls $scroll and prevents the default', ({ name, scroll, index }) => {
    const { api, root } = setup(3, 1)
    const slide = root.querySelector('[data-slot="carousel-content"] > div')!
    expect(key(slide, name)).toBe(false)
    expect(api[scroll]).toHaveBeenCalledTimes(1)
    expect(api.index).toBe(index)
  })

  it('leaves other keys alone', () => {
    const { api, root } = setup(3, 1)
    expect(key(root, 'ArrowDown')).toBe(true)
    expect(api.scrollNext).not.toHaveBeenCalled()
    expect(api.scrollPrev).not.toHaveBeenCalled()
  })

  it("leaves a nested carousel's controls to that carousel", () => {
    document.body.innerHTML = carousel(carousel())
    const [outer, inner] = document.querySelectorAll<HTMLElement>('[data-slot="carousel-content"]')
    const api = fakeApi(outer, 3, 0)
    carouselControls(options).init(api)
    const innerRoot = inner.closest('[data-slot="carousel"]')!
    const innerNext = innerRoot.querySelector<HTMLButtonElement>(
      ':scope > [data-slot="carousel-next"]',
    )!
    const innerPrevious = innerRoot.querySelector<HTMLButtonElement>(
      ':scope > [data-slot="carousel-previous"]',
    )!
    expect(innerPrevious.disabled).toBe(false)
    innerNext.click()
    expect(api.scrollNext).not.toHaveBeenCalled()
  })

  it('marks a control without a disabled property with aria-disabled', () => {
    document.body.innerHTML = `
      <div data-slot="carousel">
        <div data-slot="carousel-content"></div>
        <span data-slot="carousel-previous"></span>
      </div>`
    const api = fakeApi(document.querySelector('[data-slot="carousel-content"]')!, 2, 0)
    carouselControls(options).init(api)
    const previous = document.querySelector('[data-slot="carousel-previous"]')!
    expect(previous.getAttribute('aria-disabled')).toBe('true')
    api.index = 1
    api.emit('select')
    expect(previous.hasAttribute('aria-disabled')).toBe(false)
  })

  it('calls onInit with the API once the controls are set up', () => {
    document.body.innerHTML = carousel()
    const api = fakeApi(document.querySelector('[data-slot="carousel-content"]')!, 2, 0)
    const onInit = vi.fn(() => {
      expect(document.querySelector<HTMLButtonElement>(options.previous)!.disabled).toBe(true)
    })
    carouselControls({ ...options, onInit }).init(api)
    expect(onInit).toHaveBeenCalledTimes(1)
    expect(onInit).toHaveBeenCalledWith(api)
  })

  it('removes its listeners on destroy', () => {
    const { api, plugin, root, next } = setup(3, 0)
    expect(api.listenerCount()).toBe(2)
    plugin.destroy()
    expect(api.listenerCount()).toBe(0)
    next.click()
    key(root, 'ArrowRight')
    expect(api.scrollNext).not.toHaveBeenCalled()
  })
})
