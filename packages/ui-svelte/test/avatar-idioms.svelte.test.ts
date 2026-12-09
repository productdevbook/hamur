import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import AvatarAuditFixture from './fixtures/AvatarAuditFixture.svelte'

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

const apps: Record<string, any>[] = []
afterEach(() => {
  window.Image = OriginalImage
  vi.useRealTimers()
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state(props)
  apps.push(mount(AvatarAuditFixture, { target: container, props: current }))
  flushSync()
  await tick()
  await tick()
  return {
    container,
    root: () => container.querySelector('[data-testid=root]') as HTMLElement,
    image: () => container.querySelector('[data-testid=image]') as HTMLImageElement | null,
    fallback: () => container.querySelector('[data-testid=fallback]') as HTMLElement | null,
    async update(next: Record<string, unknown>) {
      Object.assign(current, next)
      await tick()
      await tick()
    },
  }
}

const settle = async () => {
  await tick()
  await tick()
}
const load = async (index = images.length - 1) => {
  images[index].complete = true
  images[index].naturalWidth = 10
  images[index].onload?.()
  await settle()
}

describe('Avatar: loading', () => {
  it('shows the image after load and hides the fallback', async () => {
    const view = await render({ image: { src: 'a.png' } })
    expect(view.image()).toBe(null)
    expect(view.fallback()).not.toBe(null)
    await load()
    expect(view.image()?.getAttribute('src')).toBe('a.png')
    expect(view.fallback()).toBe(null)
  })

  it('keeps the fallback after an error', async () => {
    const view = await render({ image: { src: 'a.png' } })
    images[0].onerror?.()
    await settle()
    expect(view.image()).toBe(null)
    expect(view.fallback()).not.toBe(null)
  })

  it('preloads with srcSet, sizes, crossOrigin and referrerPolicy', async () => {
    await render({
      image: {
        src: 'a.png',
        srcSet: 'a2.png 2x',
        sizes: '10px',
        crossOrigin: 'anonymous',
        referrerPolicy: 'no-referrer',
      },
    })
    expect(images[0].src).toBe('a.png')
    expect(images[0].srcset).toBe('a2.png 2x')
    expect(images[0].sizes).toBe('10px')
    expect(images[0].crossOrigin).toBe('anonymous')
    expect(images[0].referrerPolicy).toBe('no-referrer')
  })

  it('preloads with the lower-case Svelte names', async () => {
    const view = await render({
      image: {
        src: 'a.png',
        srcset: 'a2.png 2x',
        crossorigin: 'anonymous',
        referrerpolicy: 'origin',
      },
    })
    expect(images[0].srcset).toBe('a2.png 2x')
    expect(images[0].crossOrigin).toBe('anonymous')
    expect(images[0].referrerPolicy).toBe('origin')
    await load()
    expect(view.image()?.getAttribute('srcset')).toBe('a2.png 2x')
    expect(view.image()?.getAttribute('crossorigin')).toBe('anonymous')
    expect(view.image()?.getAttribute('referrerpolicy')).toBe('origin')
  })

  it('preloads again for a new source and ignores the old load', async () => {
    const view = await render({ image: { src: 'a.png' } })
    await view.update({ image: { src: 'b.png' } })
    expect(images).toHaveLength(2)
    images[0].onload?.()
    await settle()
    expect(view.image()).toBe(null)
    await load(1)
    expect(view.image()?.getAttribute('src')).toBe('b.png')
  })

  it('writes src after srcset on the image', async () => {
    const view = await render({ image: { src: 'a.png', srcSet: 'a2.png 2x', sizes: '10px' } })
    await load()
    const names = view.image()!.getAttributeNames()
    expect(names.indexOf('src')).toBe(names.length - 1)
  })

  it('renders an empty alt by default and the author alt', async () => {
    cached = true
    const view = await render({ image: { src: 'a.png' } })
    expect(view.image()?.getAttribute('alt')).toBe('')
    await view.update({ image: { src: 'a.png', alt: 'Me' } })
    expect(view.image()?.getAttribute('alt')).toBe('Me')
  })

  it('passes native attributes and events to the loaded image', async () => {
    cached = true
    const onclick = vi.fn()
    const view = await render({
      image: { src: 'a.png', loading: 'lazy', 'aria-label': 'x', title: 't', onclick },
    })
    const image = view.image()!
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.getAttribute('aria-label')).toBe('x')
    expect(image.title).toBe('t')
    image.click()
    expect(onclick).toHaveBeenCalledTimes(1)
  })
})

describe('Avatar: onLoadingStatusChange', () => {
  it('reports loading then loaded, never idle', async () => {
    const onLoadingStatusChange = vi.fn()
    await render({ image: { src: 'a.png', onLoadingStatusChange } })
    await load()
    expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
      'loading',
      'loaded',
    ])
  })

  it('reports loading then error', async () => {
    const onLoadingStatusChange = vi.fn()
    await render({ image: { src: 'a.png', onLoadingStatusChange } })
    images[0].onerror?.()
    await settle()
    expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual(['loading', 'error'])
  })

  it('reports error at once without a source', async () => {
    const onLoadingStatusChange = vi.fn()
    await render({ image: { onLoadingStatusChange } })
    expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual(['error'])
  })

  it('is silent on a swap between cached images', async () => {
    cached = true
    const onLoadingStatusChange = vi.fn()
    const view = await render({ image: { src: 'a.png', onLoadingStatusChange } })
    onLoadingStatusChange.mockClear()
    await view.update({ image: { src: 'b.png', onLoadingStatusChange } })
    expect(onLoadingStatusChange).not.toHaveBeenCalled()
    expect(view.image()?.getAttribute('src')).toBe('b.png')
  })

  it('calls the latest callback', async () => {
    const first = vi.fn()
    const second = vi.fn()
    const view = await render({ image: { src: 'a.png', onLoadingStatusChange: first } })
    await view.update({ image: { src: 'a.png', onLoadingStatusChange: second } })
    await load()
    expect(second).toHaveBeenCalledWith('loaded')
    expect(first).not.toHaveBeenCalledWith('loaded')
  })
})

describe('Avatar: fallback', () => {
  it('waits for the delay', async () => {
    vi.useFakeTimers()
    const view = await render({ fallback: { delay: 100 } })
    expect(view.fallback()).toBe(null)
    vi.advanceTimersByTime(99)
    await settle()
    expect(view.fallback()).toBe(null)
    vi.advanceTimersByTime(1)
    await settle()
    expect(view.fallback()).not.toBe(null)
  })

  it('restarts the delay when it changes before it passes', async () => {
    vi.useFakeTimers()
    const view = await render({ fallback: { delay: 100 } })
    vi.advanceTimersByTime(60)
    await view.update({ fallback: { delay: 101 } })
    vi.advanceTimersByTime(60)
    await settle()
    expect(view.fallback()).toBe(null)
    vi.advanceTimersByTime(41)
    await settle()
    expect(view.fallback()).not.toBe(null)
  })

  it('keeps a shown fallback when delay changes', async () => {
    vi.useFakeTimers()
    const view = await render({ fallback: { delay: 0 } })
    await view.update({ fallback: { delay: 500 } })
    expect(view.fallback()).not.toBe(null)
  })

  it('renders without an Image', async () => {
    const view = await render({ showImage: false })
    expect(view.fallback()?.textContent).toBe('AC')
  })

  it('leaves no delay timer after unmount', async () => {
    vi.useFakeTimers()
    const view = await render({ fallback: { delay: 100 } })
    await view.update({ showFallback: false })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('shows again when a loaded image unmounts', async () => {
    const view = await render({ image: { src: 'a.png' } })
    await load()
    expect(view.fallback()).toBe(null)
    await view.update({ showImage: false })
    expect(view.fallback()).not.toBe(null)
  })

  it('gives the state to a class function', async () => {
    const view = await render({
      fallback: {
        class: (state: { imageLoadingStatus: string }) => `s-${state.imageLoadingStatus}`,
      },
      image: { src: 'a.png' },
    })
    expect(view.fallback()?.className).toBe('s-loading')
  })
})

describe('Avatar: keepMounted', () => {
  it('renders in place, with data-loading and aria-hidden until loaded', async () => {
    const view = await render({ image: { src: 'a.png', keepMounted: true } })
    const image = view.image()!
    expect(images).toHaveLength(0)
    expect(image.hasAttribute('data-loading')).toBe(true)
    expect(image.getAttribute('aria-hidden')).toBe('true')
    image.dispatchEvent(new Event('load'))
    await settle()
    expect(image.hasAttribute('data-loading')).toBe(false)
    expect(image.hasAttribute('aria-hidden')).toBe(false)
    expect(view.fallback()).toBe(null)
  })

  it('marks an error', async () => {
    const view = await render({ image: { src: 'a.png', keepMounted: true } })
    view.image()!.dispatchEvent(new Event('error'))
    await settle()
    expect(view.image()!.hasAttribute('data-error')).toBe(true)
    expect(view.fallback()).not.toBe(null)
  })

  it('runs the author onload and onerror too', async () => {
    const onload = vi.fn()
    const onerror = vi.fn()
    const view = await render({ image: { src: 'a.png', keepMounted: true, onload, onerror } })
    view.image()!.dispatchEvent(new Event('load'))
    view.image()!.dispatchEvent(new Event('error'))
    await settle()
    expect(onload).toHaveBeenCalledTimes(1)
    expect(onerror).toHaveBeenCalledTimes(1)
  })

  it('checks the status again when the source changes', async () => {
    const view = await render({ image: { src: 'a.png', keepMounted: true } })
    const image = view.image()!
    expect(image.hasAttribute('data-loading')).toBe(true)
    Object.defineProperty(image, 'complete', { configurable: true, get: () => true })
    Object.defineProperty(image, 'naturalWidth', { configurable: true, get: () => 10 })
    await view.update({ image: { src: 'b.png', keepMounted: true } })
    expect(view.image()!.hasAttribute('data-loading')).toBe(false)
    expect(view.fallback()).toBe(null)
  })

  it('mounts a complete image without the starting phase', async () => {
    const onLoadingStatusChange = vi.fn()
    const proto = HTMLImageElement.prototype
    const complete = Object.getOwnPropertyDescriptor(proto, 'complete')!
    const width = Object.getOwnPropertyDescriptor(proto, 'naturalWidth')!
    Object.defineProperty(proto, 'complete', { configurable: true, get: () => true })
    Object.defineProperty(proto, 'naturalWidth', { configurable: true, get: () => 10 })
    try {
      const view = await render({
        image: { src: 'a.png', keepMounted: true, onLoadingStatusChange },
      })
      expect(view.fallback()).toBe(null)
      expect(view.image()!.hasAttribute('data-starting-style')).toBe(false)
      expect(onLoadingStatusChange).toHaveBeenLastCalledWith('loaded')
    } finally {
      Object.defineProperty(proto, 'complete', complete)
      Object.defineProperty(proto, 'naturalWidth', width)
    }
  })
})

describe('Avatar: render, refs, class and style', () => {
  it('renders the image through a render snippet with state', async () => {
    cached = true
    const view = await render({ image: { src: 'a.png' }, renderImage: true })
    expect(view.image()?.getAttribute('data-rendered')).toBe('loaded')
    expect(view.image()?.getAttribute('src')).toBe('a.png')
  })

  it('binds a ref on the root and the image', async () => {
    cached = true
    const record = vi.fn()
    await render({ image: { src: 'a.png' }, record })
    const refs = record.mock.calls.at(-1)![1] as Record<string, HTMLElement | null>
    expect(refs.root?.tagName).toBe('SPAN')
    expect(refs.image?.tagName).toBe('IMG')
    expect(refs.fallback).toBe(null)
  })

  it('binds the fallback ref', async () => {
    const record = vi.fn()
    await render({ record })
    const refs = record.mock.calls.at(-1)![1] as Record<string, HTMLElement | null>
    expect(refs.fallback?.tagName).toBe('SPAN')
  })

  it('takes class and style forms on each part', async () => {
    cached = true
    const view = await render({
      root: { class: ['a', { b: true }], style: { color: 'red' } },
      image: {
        src: 'a.png',
        class: (state: { imageLoadingStatus: string }) => `i-${state.imageLoadingStatus}`,
        style: 'opacity: 0.5',
      },
    })
    expect(view.root().className).toBe('a b')
    expect(view.root().style.color).toBe('red')
    expect(view.image()?.className).toBe('i-loaded')
    expect(view.image()?.style.opacity).toBe('0.5')
  })

  it('takes React-cased event names on the root', async () => {
    const onClick = vi.fn()
    const view = await render({ root: { onClick } })
    view.root().click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})
