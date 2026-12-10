import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Avatar } from '../src/avatar'

interface FakeImage {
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

const images: FakeImage[] = []
const OriginalImage = window.Image
let cached = false

beforeEach(() => {
  cached = false
  images.length = 0
  window.Image = function FakeImage() {
    let src = ''
    const image: FakeImage = {
      complete: false,
      naturalWidth: 0,
      onload: null,
      onerror: null,
      srcset: '',
      sizes: '',
      crossOrigin: null,
      referrerPolicy: '',
      get src() {
        return src
      },
      set src(value) {
        src = value
        if (cached) {
          image.complete = true
          image.naturalWidth = 10
        }
      },
    }
    images.push(image)
    return image
  } as unknown as typeof window.Image
})

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  window.Image = OriginalImage
  vi.useRealTimers()
})

async function mount(tree: () => VNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: tree })
  app.mount(container)
  await nextTick()
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
}
const load = async (index = -1) => {
  images.at(index)?.onload?.()
  await settle()
}
const fail = async (index = -1) => {
  images.at(index)?.onerror?.()
  await settle()
}
const img = (container: Element) => container.querySelector('img')
const fallback = (container: Element) => container.querySelector('[data-testid="fallback"]')

const tree = () =>
  h(Avatar.Root, () => [h(Avatar.Image, { src: 'a.png' }), h(Avatar.Fallback, () => 'AL')])

describe('Avatar: the idioms of the Avatar before the primitive', () => {
  it('renders the root and the fallback as spans, and no image until it loads', async () => {
    const container = await mount(() =>
      h(Avatar.Root, { 'data-testid': 'root' }, () => [
        h(Avatar.Image, { src: 'a.png', alt: 'Ada' }),
        h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL'),
      ]),
    )
    expect(container.firstElementChild!.tagName).toBe('SPAN')
    expect(fallback(container)!.tagName).toBe('SPAN')
    expect(img(container)).toBe(null)
    expect(images).toHaveLength(1)
    expect(images[0].src).toBe('a.png')
    await load()
    const image = img(container)!
    expect(image.getAttribute('src')).toBe('a.png')
    expect(image.getAttribute('alt')).toBe('Ada')
    expect(fallback(container)).toBe(null)
  })

  it('shows the fallback when the image fails, and reports each status once', async () => {
    const onLoadingStatusChange = vi.fn()
    const container = await mount(() =>
      h(Avatar.Root, () => [
        h(Avatar.Image, { src: 'a.png', onLoadingStatusChange }),
        h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL'),
      ]),
    )
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading']])
    await fail()
    expect(img(container)).toBe(null)
    expect(fallback(container)).not.toBe(null)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['error']])
  })

  it('reports a cached image as loaded with no fallback, and stays silent on a cached swap', async () => {
    cached = true
    const onLoadingStatusChange = vi.fn()
    const src = ref('a.png')
    const container = await mount(() =>
      h(Avatar.Root, () => [
        h(Avatar.Image, { src: src.value, onLoadingStatusChange }),
        h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL'),
      ]),
    )
    expect(img(container)!.getAttribute('src')).toBe('a.png')
    expect(fallback(container)).toBe(null)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded']])
    src.value = 'b.png'
    await settle()
    expect(img(container)!.getAttribute('src')).toBe('b.png')
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded']])
  })

  it('preloads the new source when `src` changes mid-load and ignores the old one', async () => {
    const onLoadingStatusChange = vi.fn()
    const src = ref('a.png')
    const container = await mount(() =>
      h(Avatar.Root, () => [
        h(Avatar.Image, { src: src.value, onLoadingStatusChange }),
        h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL'),
      ]),
    )
    src.value = 'b.png'
    await settle()
    expect(images.map((image) => image.src)).toEqual(['a.png', 'b.png'])
    await load(0)
    expect(img(container)).toBe(null)
    expect(fallback(container)).not.toBe(null)
    await load(1)
    expect(img(container)!.getAttribute('src')).toBe('b.png')
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded']])
  })

  it('calls the latest `onLoadingStatusChange`', async () => {
    const first = vi.fn()
    const second = vi.fn()
    const callback = ref(first)
    await mount(() =>
      h(Avatar.Root, () =>
        h(Avatar.Image, { src: 'a.png', onLoadingStatusChange: callback.value }),
      ),
    )
    callback.value = second
    await settle()
    await load()
    expect(first.mock.calls).toEqual([['loading']])
    expect(second.mock.calls).toEqual([['loaded']])
    expect(images).toHaveLength(1)
  })

  it('reports an error at once with no source', async () => {
    const onLoadingStatusChange = vi.fn()
    const container = await mount(() =>
      h(Avatar.Root, () => [
        h(Avatar.Image, { onLoadingStatusChange }),
        h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL'),
      ]),
    )
    expect(images).toHaveLength(0)
    expect(onLoadingStatusChange.mock.calls).toEqual([['error']])
    expect(fallback(container)).not.toBe(null)
  })

  it('preloads with srcSet, sizes, crossOrigin and referrerPolicy, in either spelling', async () => {
    const props = [
      { src: 'a.png', srcSet: 'a.png 1x', sizes: '10px', crossOrigin: 'anonymous' },
      { src: 'b.png', srcset: 'b.png 1x', crossorigin: 'use-credentials' },
      { src: 'c.png', referrerpolicy: 'no-referrer' },
    ]
    for (const image of props) {
      await mount(() => h(Avatar.Root, () => h(Avatar.Image, image)))
    }
    expect(images[0]).toMatchObject({ srcset: 'a.png 1x', sizes: '10px', crossOrigin: 'anonymous' })
    expect(images[1]).toMatchObject({ srcset: 'b.png 1x', crossOrigin: 'use-credentials' })
    expect(images[2]).toMatchObject({ referrerPolicy: 'no-referrer' })
  })

  it('gives the image an empty alt unless it has one, to a render function too', async () => {
    const seen: unknown[] = []
    const container = await mount(() =>
      h(Avatar.Root, () => [
        h(Avatar.Image, { src: 'a.png', 'data-testid': 'default' }),
        h(Avatar.Image, {
          src: 'a.png',
          render: (props: Record<string, unknown>) => {
            seen.push(props.alt)
            return h('img', props)
          },
        }),
      ]),
    )
    await load(0)
    await load(1)
    expect(container.querySelector('[data-testid="default"]')!.getAttribute('alt')).toBe('')
    expect(seen.at(-1)).toBe('')
  })

  it('shows the fallback again when a loaded image unmounts', async () => {
    const shown = ref(true)
    const container = await mount(() =>
      h(Avatar.Root, () => [
        shown.value ? h(Avatar.Image, { src: 'a.png' }) : null,
        h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL'),
      ]),
    )
    await load()
    expect(fallback(container)).toBe(null)
    shown.value = false
    await settle()
    expect(img(container)).toBe(null)
    expect(fallback(container)).not.toBe(null)
  })

  it('renders a Fallback without an Image at once', async () => {
    const container = await mount(() =>
      h(Avatar.Root, () => h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL')),
    )
    expect(fallback(container)!.textContent).toBe('AL')
  })

  it('waits `delay` before showing the fallback, and keeps it once shown', async () => {
    vi.useFakeTimers()
    const delay = ref<number | undefined>(100)
    const container = await mount(() =>
      h(Avatar.Root, () =>
        h(Avatar.Fallback, { 'data-testid': 'fallback', delay: delay.value }, () => 'AL'),
      ),
    )
    expect(fallback(container)).toBe(null)
    vi.advanceTimersByTime(99)
    await settle()
    expect(fallback(container)).toBe(null)
    vi.advanceTimersByTime(1)
    await settle()
    expect(fallback(container)).not.toBe(null)
    delay.value = 200
    await settle()
    expect(fallback(container)).not.toBe(null)
  })

  it('restarts the delay when it changes before it elapses', async () => {
    vi.useFakeTimers()
    const delay = ref(100)
    const container = await mount(() =>
      h(Avatar.Root, () =>
        h(Avatar.Fallback, { 'data-testid': 'fallback', delay: delay.value }, () => 'AL'),
      ),
    )
    vi.advanceTimersByTime(50)
    delay.value = 100_000
    await settle()
    vi.advanceTimersByTime(60)
    await settle()
    expect(fallback(container)).toBe(null)
    delay.value = 0
    await settle()
    expect(fallback(container)).not.toBe(null)
  })

  it('hides a delayed fallback for good once the image loads', async () => {
    vi.useFakeTimers()
    const container = await mount(() =>
      h(Avatar.Root, () => [
        h(Avatar.Image, { src: 'a.png' }),
        h(Avatar.Fallback, { 'data-testid': 'fallback', delay: 100 }, () => 'AL'),
      ]),
    )
    await load()
    vi.advanceTimersByTime(100)
    await settle()
    expect(fallback(container)).toBe(null)
    expect(img(container)).not.toBe(null)
  })

  it('passes the state to `render`, `className` and `style` functions of each part', async () => {
    const seen: Record<string, unknown[]> = { root: [], image: [], fallback: [] }
    const container = await mount(() =>
      h(
        Avatar.Root,
        {
          className: (state: { imageLoadingStatus: string }) => {
            seen.root.push(state)
            return `root-${state.imageLoadingStatus}`
          },
        },
        () => [
          h(Avatar.Image, {
            src: 'a.png',
            style: (state: { imageLoadingStatus: string }) => ({
              opacity: state.imageLoadingStatus === 'loaded' ? 1 : 0,
            }),
            render: (props: Record<string, unknown>, state: { imageLoadingStatus: string }) => {
              seen.image.push(state)
              return h('img', { ...props, 'data-status': state.imageLoadingStatus })
            },
          }),
          h(Avatar.Fallback, {
            'data-testid': 'fallback',
            className: (state: { imageLoadingStatus: string }) => {
              seen.fallback.push(state)
              return `fallback-${state.imageLoadingStatus}`
            },
          }),
        ],
      ),
    )
    expect(container.firstElementChild!.className).toBe('root-loading')
    expect(fallback(container)!.className).toBe('fallback-loading')
    await load()
    expect(container.firstElementChild!.className).toBe('root-loaded')
    const image = img(container)!
    expect(image.getAttribute('data-status')).toBe('loaded')
    expect(image.style.opacity).toBe('1')
    expect(seen.root.at(-1)).toEqual({ imageLoadingStatus: 'loaded' })
    expect(seen.image.at(-1)).toMatchObject({ imageLoadingStatus: 'loaded' })
    expect(seen.fallback.at(-1)).toEqual({ imageLoadingStatus: 'loading' })
  })

  it('merges `class` and an object `style` on each part', async () => {
    const container = await mount(() =>
      h(Avatar.Root, { class: 'root', style: { color: 'red' } }, () =>
        h(Avatar.Fallback, { 'data-testid': 'fallback', class: ['a', { b: true }] }, () => 'AL'),
      ),
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.className).toBe('root')
    expect(root.style.color).toBe('red')
    expect(fallback(container)!.className).toBe('a b')
  })

  it('resolves refs on each part to its element', async () => {
    const root = ref<{ $el: Element } | null>(null)
    const image = vi.fn()
    const fallbackRef = ref<{ $el: Element } | null>(null)
    await mount(() =>
      h(Avatar.Root, { ref: root }, () => [
        h(Avatar.Image, { src: 'a.png', ref: image }),
        h(Avatar.Fallback, { ref: fallbackRef }, () => 'AL'),
      ]),
    )
    expect(root.value!.$el).toBeInstanceOf(HTMLSpanElement)
    expect(fallbackRef.value!.$el).toBeInstanceOf(HTMLSpanElement)
    await load()
    expect(image.mock.lastCall![0].$el).toBeInstanceOf(HTMLImageElement)
  })

  it('keeps a `keepMounted` image in the page and reads its load events', async () => {
    const onLoadingStatusChange = vi.fn()
    const onLoad = vi.fn()
    const container = await mount(() =>
      h(Avatar.Root, () => [
        h(Avatar.Image, { keepMounted: true, src: 'a.png', onLoad, onLoadingStatusChange }),
        h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AL'),
      ]),
    )
    const image = img(container)!
    expect(images).toHaveLength(0)
    expect(image.hasAttribute('data-loading')).toBe(true)
    expect(image.getAttribute('aria-hidden')).toBe('true')
    expect(fallback(container)).not.toBe(null)
    image.dispatchEvent(new Event('load'))
    await settle()
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(image.hasAttribute('data-loading')).toBe(false)
    expect(image.hasAttribute('aria-hidden')).toBe(false)
    expect(fallback(container)).toBe(null)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded']])
  })

  it('marks a failed `keepMounted` image with data-error', async () => {
    const container = await mount(() =>
      h(Avatar.Root, () => h(Avatar.Image, { keepMounted: true, src: 'a.png' })),
    )
    const image = img(container)!
    image.dispatchEvent(new Event('error'))
    await settle()
    expect(image.hasAttribute('data-error')).toBe(true)
    expect(image.hasAttribute('data-loading')).toBe(false)
  })

  it('checks a `keepMounted` image again when its source changes', async () => {
    const src = ref('a.png')
    const container = await mount(() =>
      h(Avatar.Root, () => h(Avatar.Image, { keepMounted: true, src: src.value })),
    )
    const image = img(container)!
    Object.defineProperty(image, 'complete', { configurable: true, value: true })
    Object.defineProperty(image, 'naturalWidth', { configurable: true, value: 10 })
    src.value = 'b.png'
    await settle()
    expect(image.hasAttribute('data-loading')).toBe(false)
    expect(image.hasAttribute('aria-hidden')).toBe(false)
  })

  it('lets a `keepMounted` image`s `onError` skip the status update with `preventBaseUIHandler`', async () => {
    const container = await mount(() =>
      h(Avatar.Root, () =>
        h(Avatar.Image, {
          keepMounted: true,
          src: 'a.png',
          onError: (event: Event & { preventBaseUIHandler(): void }) =>
            event.preventBaseUIHandler(),
        }),
      ),
    )
    const image = img(container)!
    image.dispatchEvent(new Event('error'))
    await settle()
    expect(image.hasAttribute('data-loading')).toBe(true)
    expect(image.hasAttribute('data-error')).toBe(false)
  })

  it('renders the fallback and no image on the server, and hydrates with no warning', async () => {
    const html = await renderToString(createSSRApp({ render: tree }))
    expect(html).toBe(
      '<span data-slot="avatar"><!----><span data-slot="avatar-fallback">AL</span></span>',
    )
    const kept = await renderToString(
      createSSRApp({
        render: () =>
          h(Avatar.Root, () => [
            h(Avatar.Image, { keepMounted: true, src: 'a.png', alt: '' }),
            h(Avatar.Fallback, { delay: 100 }, () => 'AL'),
          ]),
      }),
    )
    expect(kept).toBe(
      '<span data-slot="avatar"><img alt data-slot="avatar-image" aria-hidden="true" src="a.png"><!----></span>',
    )
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const app = createSSRApp({ render: tree })
    app.mount(container)
    await settle()
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    app.unmount()
    container.remove()
  })

  it('throws outside a Root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(mount(() => h(Avatar.Fallback))).rejects.toThrow(
      'Base UI: AvatarRootContext is missing. Avatar parts must be placed within <Avatar.Root>.',
    )
    error.mockRestore()
  })
})
