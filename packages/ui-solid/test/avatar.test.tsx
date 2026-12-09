import { createSignal, flush, Show } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { Avatar } from '../src/avatar'
import { enableReactivityDiagnostics, takeReactivityDiagnostics } from './diagnostics'

// Upstream's tests swap the status through `vi.mock` of a React hook module. Here the status comes
// from a stubbed `window.Image`, which `preloadImage` of `@hamur/ui-dom` drives.
type Outcome = 'loaded' | 'error'

function stubImage(outcome: Outcome) {
  const original = window.Image
  class StubImage {
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    complete = false
    naturalWidth = outcome === 'loaded' ? 10 : 0
    crossOrigin: string | null = null
    set src(_value: string) {
      queueMicrotask(() => (outcome === 'loaded' ? this.onload : this.onerror)?.())
    }
  }
  window.Image = StubImage as unknown as typeof window.Image
  return () => {
    window.Image = original
  }
}

async function settle() {
  flush()
  await new Promise((resolve) => setTimeout(resolve, 0))
  flush()
}

describe('Avatar', () => {
  let restore = () => {}
  afterEach(() => restore())

  it('does not render the fallback once the image loaded', async () => {
    restore = stubImage('loaded')
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Image src="avatar.png" />
        <Avatar.Fallback data-testid="fallback">AC</Avatar.Fallback>
      </Avatar.Root>
    ))
    expect(container.querySelector('[data-testid="fallback"]')).not.toBe(null)
    await settle()
    expect(container.querySelector('img')).not.toBe(null)
    expect(container.querySelector('[data-testid="fallback"]')).toBe(null)
  })

  // BN-268: the image copied its status to the root from an effect, a flush behind the image.
  it('gives the root the image status without a reactivity diagnostic', async () => {
    enableReactivityDiagnostics()
    restore = stubImage('loaded')
    const [shown, setShown] = createSignal(true)
    const { container } = render(() => (
      <Avatar.Root data-testid="root">
        <Show when={shown()}>
          <Avatar.Image src="avatar.png" />
        </Show>
        <Avatar.Fallback data-testid="fallback">AC</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    expect(container.querySelector('img')).not.toBe(null)
    expect(container.querySelector('[data-testid="fallback"]')).toBe(null)
    setShown(false)
    await settle()
    expect(container.querySelector('[data-testid="fallback"]')).not.toBe(null)
    setShown(true)
    await settle()
    expect(container.querySelector('[data-testid="fallback"]')).toBe(null)
    expect(takeReactivityDiagnostics()).toEqual([])
  })

  it('renders the fallback when the image fails to load', async () => {
    restore = stubImage('error')
    const onLoadingStatusChange = vi.fn()
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Image src="avatar.png" onLoadingStatusChange={onLoadingStatusChange} />
        <Avatar.Fallback>AC</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    expect(container.querySelector('img')).toBe(null)
    expect(container.textContent).toBe('AC')
    expect(onLoadingStatusChange).toHaveBeenLastCalledWith('error')
  })

  it('shows the fallback again when a loaded image is unmounted', async () => {
    restore = stubImage('loaded')
    const [shown, setShown] = createSignal(true)
    const { container } = render(() => (
      <Avatar.Root>
        <Show when={shown()}>
          <Avatar.Image src="avatar.png" />
        </Show>
        <Avatar.Fallback data-testid="fallback">AC</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    expect(container.querySelector('[data-testid="fallback"]')).toBe(null)
    setShown(false)
    await settle()
    expect(container.querySelector('[data-testid="fallback"]')).not.toBe(null)
  })
})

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

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

describe('Avatar: the idioms of the Avatar before the primitive', () => {
  const images: FakeImage[] = []
  const OriginalImage = window.Image
  beforeEach(() => {
    images.length = 0
    window.Image = function FakeImage() {
      const image: FakeImage = {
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
      images.push(image)
      return image
    } as unknown as typeof window.Image
  })
  afterEach(() => {
    window.Image = OriginalImage
    vi.useRealTimers()
  })

  const load = async (index = -1) => {
    const image = images.at(index)!
    image.naturalWidth = 10
    image.onload?.()
    await settle()
  }
  const fail = async (index = -1) => {
    images.at(index)!.onerror?.()
    await settle()
  }
  const fallback = (container: Element) => container.querySelector('[data-testid="fallback"]')

  it('loads: no img until the image loads, then the img with an empty alt and no fallback', async () => {
    const onLoadingStatusChange = vi.fn()
    const { container } = render(() => (
      <Avatar.Root data-testid="root">
        <Avatar.Image src="a.png" onLoadingStatusChange={onLoadingStatusChange} />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    expect(container.firstElementChild!.tagName).toBe('SPAN')
    expect(container.querySelector('img')).toBe(null)
    expect(fallback(container)).not.toBe(null)
    expect(images).toHaveLength(1)
    expect(images[0].src).toBe('a.png')
    await load()
    const image = container.querySelector('img')!
    expect(image.getAttribute('src')).toBe('a.png')
    expect(image.getAttribute('alt')).toBe('')
    expect(fallback(container)).toBe(null)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['loaded']])
  })

  it('errors: the fallback stays and the callback reports loading then error', async () => {
    const onLoadingStatusChange = vi.fn()
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Image src="a.png" onLoadingStatusChange={onLoadingStatusChange} />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    await fail()
    expect(container.querySelector('img')).toBe(null)
    expect(fallback(container)).not.toBe(null)
    expect(onLoadingStatusChange.mock.calls).toEqual([['loading'], ['error']])
  })

  it('reports error at once without a source', async () => {
    const onLoadingStatusChange = vi.fn()
    render(() => (
      <Avatar.Root>
        <Avatar.Image onLoadingStatusChange={onLoadingStatusChange} />
      </Avatar.Root>
    ))
    await settle()
    expect(onLoadingStatusChange).toHaveBeenLastCalledWith('error')
    expect(images).toHaveLength(0)
  })

  it('preloads again for a new source mid-load and ignores the old load', async () => {
    const [src, setSrc] = createSignal('a.png')
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Image src={src()} srcSet="b.png 2x" sizes="10px" />
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    setSrc('c.png')
    await settle()
    expect(images).toHaveLength(2)
    expect(images[1].src).toBe('c.png')
    expect(images[1].srcset).toBe('b.png 2x')
    expect(images[1].sizes).toBe('10px')
    await load(0)
    expect(container.querySelector('img')).toBe(null)
    await load(1)
    expect(container.querySelector('img')!.getAttribute('src')).toBe('c.png')
  })

  it('forwards crossOrigin and referrerPolicy (either case) to the preload', async () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image
          src="a.png"
          crossorigin="anonymous"
          referrerpolicy="no-referrer"
          srcset="x 2x"
        />
      </Avatar.Root>
    ))
    await settle()
    expect(images[0].crossOrigin).toBe('anonymous')
    expect(images[0].referrerPolicy).toBe('no-referrer')
    expect(images[0].srcset).toBe('x 2x')
    await load()
  })

  it('shows the fallback after a delay, keeps it shown, and restarts on a change', async () => {
    vi.useFakeTimers()
    const [delay, setDelay] = createSignal(100)
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Fallback data-testid="fallback" delay={delay()}>
          AL
        </Avatar.Fallback>
      </Avatar.Root>
    ))
    flush()
    expect(fallback(container)).toBe(null)
    vi.advanceTimersByTime(99)
    flush()
    expect(fallback(container)).toBe(null)
    vi.advanceTimersByTime(1)
    flush()
    expect(fallback(container)).not.toBe(null)
    setDelay(500)
    flush()
    expect(fallback(container)).not.toBe(null)
  })

  it('restarts the delay when it changes before it passed', async () => {
    vi.useFakeTimers()
    const [delay, setDelay] = createSignal(100)
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Fallback data-testid="fallback" delay={delay()}>
          AL
        </Avatar.Fallback>
      </Avatar.Root>
    ))
    flush()
    vi.advanceTimersByTime(50)
    setDelay(200)
    flush()
    vi.advanceTimersByTime(150)
    flush()
    expect(fallback(container)).toBe(null)
    vi.advanceTimersByTime(50)
    flush()
    expect(fallback(container)).not.toBe(null)
  })

  it('renders the fallback with no delay at once and without an Image', async () => {
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    expect(fallback(container)).not.toBe(null)
  })

  // A real browser reports the missing source's error within the settle.
  it.skipIf(isBrowser)(
    'keepMounted: renders the img, does not preload, and follows its load and error events',
    async () => {
      const onLoad = vi.fn()
      const onLoadingStatusChange = vi.fn()
      const { container } = render(() => (
        <Avatar.Root data-testid="root">
          <Avatar.Image
            src="a.png"
            keepMounted
            onLoad={onLoad}
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback data-testid="fallback">AL</Avatar.Fallback>
        </Avatar.Root>
      ))
      await settle()
      const image = container.querySelector('img')!
      expect(images).toHaveLength(0)
      expect(image.getAttribute('aria-hidden')).toBe('true')
      expect(image.hasAttribute('data-loading')).toBe(true)
      expect(fallback(container)).not.toBe(null)
      image.dispatchEvent(new Event('load'))
      await settle()
      expect(onLoad).toHaveBeenCalledTimes(1)
      expect(image.hasAttribute('aria-hidden')).toBe(false)
      expect(image.hasAttribute('data-loading')).toBe(false)
      expect(fallback(container)).toBe(null)
      image.dispatchEvent(new Event('error'))
      await settle()
      expect(image.hasAttribute('data-error')).toBe(true)
      expect(onLoadingStatusChange).toHaveBeenLastCalledWith('error')
    },
  )

  it('keepMounted: keeps the author aria-hidden', async () => {
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Image src="a.png" keepMounted aria-hidden="false" />
      </Avatar.Root>
    ))
    await settle()
    expect(container.querySelector('img')!.getAttribute('aria-hidden')).toBe('false')
  })

  it('writes sizes and srcset before src, and native attributes', async () => {
    const { container } = render(() => (
      <Avatar.Root>
        <Avatar.Image src="a.png" srcSet="b.png 2x" sizes="10px" keepMounted loading="lazy" />
      </Avatar.Root>
    ))
    await settle()
    const image = container.querySelector('img')!
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.getAttribute('srcset')).toBe('b.png 2x')
    expect(image.getAttribute('sizes')).toBe('10px')
    expect(image.getAttribute('src')).toBe('a.png')
    const names = [...image.attributes].map((a) => a.name)
    expect(names.indexOf('srcset')).toBeLessThan(names.indexOf('src'))
    expect(names.indexOf('sizes')).toBeLessThan(names.indexOf('src'))
  })

  it('takes className and style functions of each part state', async () => {
    const { container } = render(() => (
      <Avatar.Root
        class="own"
        className={(state) => `root-${state.imageLoadingStatus}`}
        style={(state) => ({ '--status': state.imageLoadingStatus })}
      >
        <Avatar.Image src="a.png" className={(state) => `image-${state.imageLoadingStatus}`} />
        <Avatar.Fallback
          data-testid="fallback"
          className={(state) => `fallback-${state.imageLoadingStatus}`}
        >
          AL
        </Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    const root = container.firstElementChild!
    expect(root.className).toBe('own root-loading')
    expect(root.getAttribute('style')).toContain('--status')
    expect(fallback(container)!.className).toBe('fallback-loading')
    await load()
    expect(container.querySelector('img')!.className).toBe('image-loaded')
    expect(root.className).toBe('own root-loaded')
  })

  it('takes render functions of each part state', async () => {
    const { container } = render(() => (
      <Avatar.Root
        render={(props, state) => <figure {...props} data-state={state.imageLoadingStatus} />}
      >
        <Avatar.Image src="a.png" render={(props) => <img {...props} data-custom="" />} />
        <Avatar.Fallback data-testid="fallback" render={(props) => <b {...props} />}>
          AL
        </Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    const root = container.firstElementChild!
    expect(root.tagName).toBe('FIGURE')
    expect(root.getAttribute('data-state')).toBe('loading')
    expect(fallback(container)!.tagName).toBe('B')
    await load()
    expect(container.querySelector('img')!.hasAttribute('data-custom')).toBe(true)
    expect(root.getAttribute('data-state')).toBe('loaded')
  })

  it('gives each part its ref', async () => {
    const refs: Record<string, Element | null> = { root: null, image: null, fallback: null }
    const imageRefs: Element[] = []
    const { container } = render(() => (
      <Avatar.Root ref={(element) => (refs.root = element)}>
        <Avatar.Image
          src="a.png"
          keepMounted
          ref={[(element) => (refs.image = element), (element) => imageRefs.push(element)]}
        />
        <Avatar.Fallback ref={(element) => (refs.fallback = element)}>AL</Avatar.Fallback>
      </Avatar.Root>
    ))
    await settle()
    expect(refs.root).toBe(container.firstElementChild)
    expect(refs.image).toBe(container.querySelector('img'))
    expect(imageRefs[0]).toBe(container.querySelector('img'))
    expect(refs.fallback).toBe(container.querySelector('span span'))
  })

  it('throws outside a Root', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(() => <Avatar.Image src="a.png" />)).toThrow(/AvatarRootContext is missing/)
    spy.mockRestore()
  })

  it('calls a function child of the Root and the Fallback with the state', async () => {
    const { container } = render(() => (
      <>
        <Avatar.Root data-testid="root">
          {(state) => `root:${state.imageLoadingStatus}`}
        </Avatar.Root>
        <Avatar.Root>
          <Avatar.Fallback data-testid="fallback">
            {(state) => `fallback:${state.imageLoadingStatus}`}
          </Avatar.Fallback>
        </Avatar.Root>
      </>
    ))
    await settle()
    expect(fallback(container)!.textContent).toBe('fallback:idle')
    expect(container.querySelector('[data-testid="root"]')!.textContent).toBe('root:idle')
  })
})
