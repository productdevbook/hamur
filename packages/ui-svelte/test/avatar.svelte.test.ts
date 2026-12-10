import { mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AvatarFixture from './fixtures/AvatarFixture.svelte'

interface MockImage {
  complete: boolean
  naturalWidth: number
  onload: (() => void) | null
  onerror: (() => void) | null
  src: string
  srcset: string
  sizes: string
  crossOrigin: string | null
  referrerPolicy: string
}

const OriginalImage = window.Image
let images: MockImage[] = []
// When set, an image is complete as soon as it has a source, like a cached one.
let cached = false

beforeEach(() => {
  images = []
  cached = false
  window.Image = function MockImage() {
    const image: MockImage = {
      complete: false,
      naturalWidth: 0,
      onload: null,
      onerror: null,
      src: '',
      srcset: '',
      sizes: '',
      crossOrigin: null,
      referrerPolicy: '',
    }
    let src = ''
    Object.defineProperty(image, 'src', {
      get: () => src,
      set(value: string) {
        src = value
        if (cached) {
          image.complete = true
          image.naturalWidth = 100
        }
      },
    })
    images.push(image)
    return image
  } as unknown as typeof window.Image
})

const cleanups: (() => void)[] = []
afterEach(() => {
  window.Image = OriginalImage
  vi.useRealTimers()
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  const app = mount(AvatarFixture, { target: container, props: current })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await tick()
  return {
    container,
    update: async (next: Record<string, unknown>) => {
      Object.assign(current, next)
      await tick()
    },
    image: () => container.querySelector('[data-testid=image]') as HTMLImageElement | null,
    fallback: () => container.querySelector('[data-testid=fallback]') as HTMLElement | null,
  }
}

describe('Svelte Avatar', () => {
  it('shows the fallback while the image loads and hides it once loaded', async () => {
    const onLoadingStatusChange = vi.fn()
    const view = await render({ src: 'a.png', onLoadingStatusChange })
    expect(view.fallback()?.textContent).toBe('AC')
    expect(view.image()).toBe(null)
    expect(onLoadingStatusChange).toHaveBeenLastCalledWith('loading')

    images[0].onload?.()
    await tick()
    await tick()
    expect(onLoadingStatusChange).toHaveBeenLastCalledWith('loaded')
    expect(view.fallback()).toBe(null)
    expect(view.image()?.getAttribute('src')).toBe('a.png')
  })

  it('does not report loaded again when src swaps between loaded images', async () => {
    cached = true
    const onLoadingStatusChange = vi.fn()
    const view = await render({ src: 'a.png', onLoadingStatusChange })
    await tick()
    expect(view.image()?.getAttribute('src')).toBe('a.png')
    expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual(['loaded'])
    onLoadingStatusChange.mockClear()

    await view.update({ src: 'b.png' })
    await tick()

    expect(view.image()?.getAttribute('src')).toBe('b.png')
    expect(onLoadingStatusChange).not.toHaveBeenCalled()
  })

  it('renders an empty alt by default', async () => {
    cached = true
    const view = await render({ src: 'a.png' })
    await tick()
    expect(view.image()?.getAttribute('alt')).toBe('')
  })

  it('keeps the fallback when the image fails', async () => {
    const view = await render({ src: 'a.png' })
    images[0].onerror?.()
    await tick()
    expect(view.fallback()).not.toBe(null)
    expect(view.image()).toBe(null)
  })

  it('shows the fallback without a source', async () => {
    const onLoadingStatusChange = vi.fn()
    const view = await render({ onLoadingStatusChange })
    expect(onLoadingStatusChange).toHaveBeenLastCalledWith('error')
    expect(view.fallback()).not.toBe(null)
    expect(images).toHaveLength(0)
  })

  it('shows the fallback again when the loaded image unmounts', async () => {
    const view = await render({ src: 'a.png' })
    images[0].onload?.()
    await tick()
    await tick()
    expect(view.fallback()).toBe(null)
    await view.update({ showImage: false })
    await tick()
    expect(view.fallback()).not.toBe(null)
  })

  it('waits for the delay before showing the fallback', async () => {
    vi.useFakeTimers()
    const view = await render({ delay: 100 })
    expect(view.fallback()).toBe(null)
    vi.advanceTimersByTime(99)
    await tick()
    expect(view.fallback()).toBe(null)
    vi.advanceTimersByTime(1)
    await tick()
    expect(view.fallback()).not.toBe(null)
  })

  it('shows the fallback at once when the delay is 0', async () => {
    const view = await render({ delay: 0 })
    expect(view.fallback()).not.toBe(null)
  })

  it('keeps a shown fallback when the delay changes to a number', async () => {
    vi.useFakeTimers()
    const view = await render({ delay: 0 })
    await view.update({ delay: 500 })
    expect(view.fallback()).not.toBe(null)
  })

  it('renders the image in place with keepMounted and follows its load event', async () => {
    const view = await render({ src: 'a.png', keepMounted: true })
    const image = view.image()!
    expect(images).toHaveLength(0)
    expect(image.getAttribute('data-loading')).toBe('')
    expect(image.getAttribute('aria-hidden')).toBe('true')
    expect(view.fallback()).not.toBe(null)

    image.dispatchEvent(new Event('load'))
    await tick()
    expect(image.hasAttribute('data-loading')).toBe(false)
    expect(image.hasAttribute('aria-hidden')).toBe(false)
    expect(view.fallback()).toBe(null)
  })

  it('marks a keepMounted image that fails with data-error', async () => {
    const view = await render({ src: 'a.png', keepMounted: true })
    const image = view.image()!
    image.dispatchEvent(new Event('error'))
    await tick()
    expect(image.getAttribute('data-error')).toBe('')
    expect(image.getAttribute('aria-hidden')).toBe('true')
    expect(view.fallback()).not.toBe(null)
  })
})
