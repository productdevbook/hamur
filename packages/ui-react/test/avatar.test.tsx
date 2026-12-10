import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Avatar } from '../src/avatar'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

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

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return {
    container,
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

const load = (index = -1) => act(async () => images.at(index)?.onload?.())
const fail = (index = -1) => act(async () => images.at(index)?.onerror?.())
const img = (container: Element) => container.querySelector('img')
const fallback = (container: Element) => container.querySelector('[data-testid="fallback"]')

const withCallback = (callback: (status: string) => void) => (
  <Avatar.Root>
    <Avatar.Image src="a.png" onLoadingStatusChange={callback} />
  </Avatar.Root>
)

const withImage = (shown: boolean) => (
  <Avatar.Root>
    {shown && <Avatar.Image src="a.png" />}
    <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
  </Avatar.Root>
)

const withDelay = (delay: number | undefined) => (
  <Avatar.Root>
    <Avatar.Fallback data-testid="fallback" delay={delay}>
      AL
    </Avatar.Fallback>
  </Avatar.Root>
)

describe('Avatar: the idioms of the Avatar before the primitive', () => {
  it('renders the root and the fallback as spans, and no image until it loads', async () => {
    const { container } = await render(
      <Avatar.Root data-testid="root">
        <Avatar.Image src="a.png" alt="Ada" />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>,
    )
    const root = container.firstElementChild!
    expect(root.tagName).toBe('SPAN')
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
    const { container } = await render(
      <Avatar.Root>
        <Avatar.Image src="a.png" onLoadingStatusChange={onLoadingStatusChange} />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>,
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
    const view = (src: string) => (
      <Avatar.Root>
        <Avatar.Image src={src} onLoadingStatusChange={onLoadingStatusChange} />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>
    )
    const { container, rerender } = await render(view('a.png'))
    expect(img(container)!.getAttribute('src')).toBe('a.png')
    expect(fallback(container)).toBe(null)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded']])
    await rerender(view('b.png'))
    expect(img(container)!.getAttribute('src')).toBe('b.png')
    expect(onLoadingStatusChange.mock.calls).toEqual([['loaded']])
  })

  it('preloads the new source when `src` changes mid-load and ignores the old one', async () => {
    const onLoadingStatusChange = vi.fn()
    const view = (src: string) => (
      <Avatar.Root>
        <Avatar.Image src={src} onLoadingStatusChange={onLoadingStatusChange} />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>
    )
    const { container, rerender } = await render(view('a.png'))
    await rerender(view('b.png'))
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
    const { rerender } = await render(withCallback(first))
    await rerender(withCallback(second))
    await load()
    expect(first.mock.calls).toEqual([['loading']])
    expect(second.mock.calls).toEqual([['loaded']])
    expect(images).toHaveLength(1)
  })

  it('reports an error at once with no source', async () => {
    const onLoadingStatusChange = vi.fn()
    const { container } = await render(
      <Avatar.Root>
        <Avatar.Image onLoadingStatusChange={onLoadingStatusChange} />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>,
    )
    expect(images).toHaveLength(0)
    expect(onLoadingStatusChange.mock.calls).toEqual([['error']])
    expect(fallback(container)).not.toBe(null)
  })

  it('shows the fallback again when a loaded image unmounts', async () => {
    const { container, rerender } = await render(withImage(true))
    await load()
    expect(fallback(container)).toBe(null)
    await rerender(withImage(false))
    expect(img(container)).toBe(null)
    expect(fallback(container)).not.toBe(null)
  })

  it('renders a Fallback without an Image at once', async () => {
    const { container } = await render(
      <Avatar.Root>
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>,
    )
    expect(fallback(container)!.textContent).toBe('AL')
  })

  it('waits `delay` before showing the fallback, and keeps it once shown', async () => {
    vi.useFakeTimers()
    const { container, rerender } = await render(withDelay(100))
    expect(fallback(container)).toBe(null)
    await act(async () => vi.advanceTimersByTime(99))
    expect(fallback(container)).toBe(null)
    await act(async () => vi.advanceTimersByTime(1))
    expect(fallback(container)).not.toBe(null)
    await rerender(withDelay(200))
    expect(fallback(container)).not.toBe(null)
  })

  it('restarts the delay when it changes before it elapses', async () => {
    vi.useFakeTimers()
    const { container, rerender } = await render(withDelay(100))
    await act(async () => vi.advanceTimersByTime(50))
    await rerender(withDelay(100_000))
    await act(async () => vi.advanceTimersByTime(60))
    expect(fallback(container)).toBe(null)
    await rerender(withDelay(0))
    expect(fallback(container)).not.toBe(null)
  })

  it('hides a delayed fallback for good once the image loads', async () => {
    vi.useFakeTimers()
    const { container } = await render(
      <Avatar.Root>
        <Avatar.Image src="a.png" />
        <Avatar.Fallback data-testid="fallback" delay={100}>
          AL
        </Avatar.Fallback>
      </Avatar.Root>,
    )
    await load()
    await act(async () => vi.advanceTimersByTime(100))
    expect(fallback(container)).toBe(null)
    expect(img(container)).not.toBe(null)
  })

  it('passes the state to `render`, `className` and `style` functions of each part', async () => {
    const seen: Record<string, unknown[]> = { root: [], image: [], fallback: [] }
    const { container } = await render(
      <Avatar.Root
        className={(state) => {
          seen.root.push(state)
          return `root-${state.imageLoadingStatus}`
        }}
      >
        <Avatar.Image
          src="a.png"
          style={(state) => ({ opacity: state.imageLoadingStatus === 'loaded' ? 1 : 0 })}
          render={(props, state) => {
            seen.image.push(state)
            return <img {...props} data-status={state.imageLoadingStatus} />
          }}
        />
        <Avatar.Fallback
          data-testid="fallback"
          className={(state) => {
            seen.fallback.push(state)
            return `fallback-${state.imageLoadingStatus}`
          }}
        />
      </Avatar.Root>,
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

  it('sets object and callback refs on each part', async () => {
    const root = React.createRef<HTMLSpanElement>()
    const image = vi.fn()
    const fallbackRef = React.createRef<HTMLSpanElement>()
    await render(
      <Avatar.Root ref={root}>
        <Avatar.Image src="a.png" ref={image} />
        <Avatar.Fallback ref={fallbackRef}>AL</Avatar.Fallback>
      </Avatar.Root>,
    )
    expect(root.current).toBeInstanceOf(HTMLSpanElement)
    expect(fallbackRef.current).toBeInstanceOf(HTMLSpanElement)
    await load()
    expect(image).toHaveBeenLastCalledWith(expect.any(HTMLImageElement))
    expect(fallbackRef.current).toBe(null)
  })

  it('keeps a `keepMounted` image in the page and reads its load events', async () => {
    const onLoadingStatusChange = vi.fn()
    const onLoad = vi.fn()
    const { container } = await render(
      <Avatar.Root>
        <Avatar.Image
          keepMounted
          src="a.png"
          onLoad={onLoad}
          onLoadingStatusChange={onLoadingStatusChange}
        />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>,
    )
    const image = img(container)!
    expect(images).toHaveLength(0)
    expect(image.hasAttribute('data-loading')).toBe(true)
    expect(image.getAttribute('aria-hidden')).toBe('true')
    expect(fallback(container)).not.toBe(null)
    await act(async () => void image.dispatchEvent(new Event('load')))
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(image.hasAttribute('data-loading')).toBe(false)
    expect(image.hasAttribute('aria-hidden')).toBe(false)
    expect(fallback(container)).toBe(null)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded']])
  })

  it('lets a `keepMounted` image`s `onError` skip the status update with `preventBaseUIHandler`', async () => {
    const { container } = await render(
      <Avatar.Root>
        <Avatar.Image keepMounted src="a.png" onError={(event) => event.preventBaseUIHandler()} />
      </Avatar.Root>,
    )
    const image = img(container)!
    await act(async () => void image.dispatchEvent(new Event('error')))
    expect(image.hasAttribute('data-loading')).toBe(true)
    expect(image.hasAttribute('data-error')).toBe(false)
  })

  it('renders the fallback and no image on the server, and hydrates with no warning', async () => {
    const element = (
      <Avatar.Root>
        <Avatar.Image src="a.png" />
        <Avatar.Fallback>AL</Avatar.Fallback>
      </Avatar.Root>
    )
    const html = renderToString(element)
    expect(html).toBe('<span data-slot="avatar"><span data-slot="avatar-fallback">AL</span></span>')
    const kept = renderToString(
      <Avatar.Root>
        <Avatar.Image keepMounted src="a.png" alt="" />
        <Avatar.Fallback delay={100}>AL</Avatar.Fallback>
      </Avatar.Root>,
    )
    expect(kept).toBe(
      '<link rel="preload" as="image" href="a.png"/><span data-slot="avatar"><img alt="" data-slot="avatar-image" aria-hidden="true" src="a.png"/></span>',
    )
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    error.mockRestore()
    warn.mockRestore()
    act(() => root!.unmount())
    container.remove()
  })

  it('throws outside a Root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(render(<Avatar.Fallback />)).rejects.toThrow(
      'Base UI: AvatarRootContext is missing. Avatar parts must be placed within <Avatar.Root>.',
    )
    error.mockRestore()
  })
})
