import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { Avatar } from '../../src/avatar'
import { describeConformance } from './describeConformance'
import { flush, isJSDOM, render, screen, waitFor } from './helpers'

// 1x1 transparent PNG
const TRANSPARENT_IMAGE_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

interface MockImage {
  complete: boolean
  naturalWidth: number
  onload: (() => void) | null
  onerror: (() => void) | null
  referrerPolicy: string
  crossOrigin: string | null
  sizes: string
  src: string
  srcset: string
}

/** With `completeOnSet`, setting a source marks the image complete, as a cached image does. */
function mockImageLoading({ completeOnSet = false, naturalWidth = 100 } = {}) {
  const OriginalImage = window.Image
  const images: MockImage[] = []
  window.Image = function MockImage() {
    const image: MockImage = {
      complete: false,
      naturalWidth: 0,
      onload: null,
      onerror: null,
      referrerPolicy: '',
      crossOrigin: null,
      sizes: '',
      src: '',
      srcset: '',
    }
    for (const key of ['src', 'srcset'] as const) {
      let value = ''
      Object.defineProperty(image, key, {
        get: () => value,
        set(next: string) {
          value = next
          if (completeOnSet) {
            image.complete = true
            image.naturalWidth = naturalWidth
          }
        },
      })
    }
    images.push(image)
    return image
  } as unknown as typeof window.Image
  return {
    images,
    restore() {
      window.Image = OriginalImage
    },
  }
}

describe('<Avatar />', () => {
  let restoreImage: () => void
  function installImageMock(options?: Parameters<typeof mockImageLoading>[0]) {
    restoreImage()
    const mock = mockImageLoading(options)
    restoreImage = mock.restore
    return mock
  }
  beforeEach(() => {
    restoreImage = mockImageLoading({ completeOnSet: true }).restore
  })
  afterEach(() => {
    restoreImage()
  })

  describe('<Avatar.Root />', () => {
    describeConformance(
      (props) => h(Avatar.Root, props),
      () => ({ refInstanceof: window.HTMLSpanElement }),
    )

    it('throws outside a root', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      await expect(render(() => h(Avatar.Fallback))).rejects.toThrow(
        'Base UI: AvatarRootContext is missing. Avatar parts must be placed within <Avatar.Root>.',
      )
      error.mockRestore()
    })
  })

  describe('<Avatar.Image />', () => {
    describeConformance(
      (props) => h(Avatar.Root, () => h(Avatar.Image, { src: 'test.png', ...props })),
      () => ({ refInstanceof: window.HTMLImageElement }),
    )

    it('renders the image once it loaded and hides the fallback', async () => {
      await render(() =>
        h(Avatar.Root, () => [
          h(Avatar.Image, { src: 'avatar.png', 'data-testid': 'image' }),
          h(Avatar.Fallback, () => 'JD'),
        ]),
      )
      await waitFor(() => expect(screen.getByTestId('image')).toHaveAttribute('src', 'avatar.png'))
      expect(screen.queryByText('JD')).toBe(null)
    })

    it('shows the fallback and no image when the image fails to load', async () => {
      installImageMock({ completeOnSet: true, naturalWidth: 0 })
      await render(() =>
        h(Avatar.Root, () => [
          h(Avatar.Image, { src: 'avatar.png', 'data-testid': 'image' }),
          h(Avatar.Fallback, () => 'JD'),
        ]),
      )
      await waitFor(() => expect(screen.queryByText('JD')).not.toBe(null))
      expect(screen.queryByTestId('image')).toBe(null)
    })

    it('reports the loading status', async () => {
      const mock = installImageMock()
      const onLoadingStatusChange = vi.fn()
      await render(() =>
        h(Avatar.Root, () => h(Avatar.Image, { src: 'avatar.png', onLoadingStatusChange })),
      )
      await waitFor(() => expect(onLoadingStatusChange).toHaveBeenCalledWith('loading'))
      mock.images.at(-1)?.onload?.()
      await flush()
      await waitFor(() =>
        expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual([
          'loading',
          'loaded',
        ]),
      )
    })

    it('does not report loaded again when src swaps between loaded images', async () => {
      const onLoadingStatusChange = vi.fn()
      const { setProps } = await render(
        (props: { src: string }) =>
          h(Avatar.Root, () =>
            h(Avatar.Image, { src: props.src, onLoadingStatusChange, 'data-testid': 'image' }),
          ),
        { src: 'first.png' },
      )
      await waitFor(() => expect(screen.getByTestId('image')).toHaveAttribute('src', 'first.png'))
      expect(onLoadingStatusChange.mock.calls.map(([status]) => status)).toEqual(['loaded'])
      onLoadingStatusChange.mockClear()

      await setProps({ src: 'second.png' })
      await flush()

      expect(screen.getByTestId('image')).toHaveAttribute('src', 'second.png')
      expect(onLoadingStatusChange).not.toHaveBeenCalled()
    })

    it('renders an empty alt by default and keeps a given one', async () => {
      await render(() =>
        h(Avatar.Root, () => [
          h(Avatar.Image, { src: 'a.png', 'data-testid': 'default' }),
          h(Avatar.Image, { src: 'b.png', alt: 'Ada', 'data-testid': 'named' }),
        ]),
      )
      await waitFor(() => expect(screen.getByTestId('default')).toHaveAttribute('alt', ''))
      expect(screen.getByTestId('named')).toHaveAttribute('alt', 'Ada')
    })

    it('passes the responsive props to the loading probe', async () => {
      const mock = installImageMock()
      await render(() =>
        h(Avatar.Root, () =>
          h(Avatar.Image, { sizes: '48px', src: 'fallback.png', srcSet: 'a.png 1x, b.png 2x' }),
        ),
      )
      expect(mock.images[0].sizes).toBe('48px')
      expect(mock.images[0].srcset).toBe('a.png 1x, b.png 2x')
      expect(mock.images[0].src).toBe('fallback.png')
    })

    it.skipIf(isJSDOM)('preserves loaded status when the render element changes', async () => {
      restoreImage()
      restoreImage = () => {}
      const onLoadingStatusChange = vi.fn()
      const { setProps } = await render(
        (props: { className: string }) =>
          h(Avatar.Root, () => [
            h(Avatar.Image, {
              keepMounted: true,
              onLoadingStatusChange,
              render: h('img', {
                alt: '',
                class: props.className,
                'data-testid': 'image',
                src: TRANSPARENT_IMAGE_DATA_URI,
              }),
            }),
            h(Avatar.Fallback, () => 'JD'),
          ]),
        { className: 'initial' },
      )
      await waitFor(() => expect(screen.queryByText('JD')).toBe(null))
      expect(screen.getByTestId('image')).toHaveClass('initial')
      onLoadingStatusChange.mockClear()

      await setProps({ className: 'updated' })

      expect(screen.getByTestId('image')).toHaveClass('updated')
      expect(onLoadingStatusChange).not.toHaveBeenCalled()
    })

    describe.skipIf(!isJSDOM)('prop: keepMounted', () => {
      it('mounts the image while loading without preloading it', async () => {
        const mock = installImageMock()
        await render(() =>
          h(Avatar.Root, () => [
            h(Avatar.Image, { keepMounted: true, src: 'avatar.png', 'data-testid': 'image' }),
            h(Avatar.Fallback, () => 'JD'),
          ]),
        )
        expect(screen.getByTestId('image')).toHaveAttribute('src', 'avatar.png')
        expect(screen.getByTestId('image')).toHaveAttribute('data-loading')
        expect(screen.getByTestId('image')).toHaveAttribute('aria-hidden', 'true')
        expect(screen.getByText('JD')).not.toBe(null)
        expect(mock.images.length).toBe(0)
      })

      it('derives the status from the rendered element events', async () => {
        await render(() =>
          h(Avatar.Root, () => [
            h(Avatar.Image, { keepMounted: true, src: 'avatar.png', 'data-testid': 'image' }),
            h(Avatar.Fallback, () => 'JD'),
          ]),
        )
        screen.getByTestId('image').dispatchEvent(new Event('load'))
        await waitFor(() => expect(screen.queryByText('JD')).toBe(null))
        expect(screen.getByTestId('image')).not.toHaveAttribute('data-loading')
      })

      it('keeps the image mounted when it fails to load', async () => {
        await render(() =>
          h(Avatar.Root, () => [
            h(Avatar.Image, { keepMounted: true, src: 'avatar.png', 'data-testid': 'image' }),
            h(Avatar.Fallback, () => 'JD'),
          ]),
        )
        screen.getByTestId('image').dispatchEvent(new Event('error'))
        await waitFor(() => expect(screen.getByTestId('image')).toHaveAttribute('data-error'))
        expect(screen.getByText('JD')).not.toBe(null)
      })
    })
  })

  describe('<Avatar.Fallback />', () => {
    describeConformance(
      (props) => h(Avatar.Root, () => h(Avatar.Fallback, props)),
      () => ({ refInstanceof: window.HTMLSpanElement }),
    )

    it('does not render if the image loaded', async () => {
      await render(() =>
        h(Avatar.Root, () => [
          h(Avatar.Image, { src: 'avatar.png' }),
          h(Avatar.Fallback, { 'data-testid': 'fallback' }),
        ]),
      )
      await waitFor(() => expect(screen.queryByTestId('fallback')).toBe(null))
    })

    it('renders when no image is given', async () => {
      await render(() => h(Avatar.Root, () => [h(Avatar.Image), h(Avatar.Fallback, () => 'AC')]))
      await waitFor(() => expect(screen.queryByText('AC')).not.toBe(null))
    })

    it('shows the fallback when a loaded image is unmounted', async () => {
      const Test = defineComponent({
        setup() {
          const showImage = ref(true)
          return () =>
            h('div', [
              h('button', { onClick: () => (showImage.value = false) }, 'Hide image'),
              h(Avatar.Root, () => [
                showImage.value
                  ? h(Avatar.Image, { src: 'avatar.png', 'data-testid': 'image' })
                  : null,
                h(Avatar.Fallback, { 'data-testid': 'fallback' }, () => 'AC'),
              ]),
            ])
        },
      })
      const { user } = await render(() => h(Test))
      await waitFor(() => expect(screen.queryByTestId('fallback')).toBe(null))
      expect(screen.getByTestId('image')).not.toBe(null)

      await user.click(screen.getByText('Hide image'))
      await waitFor(() => expect(screen.getByTestId('fallback')).not.toBe(null))
      expect(screen.queryByTestId('image')).toBe(null)
    })

    it.skipIf(isJSDOM)(
      'keeps only one of image or fallback mounted when switching to image',
      async () => {
        restoreImage()
        restoreImage = () => {}
        ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED =
          false
        const Test = defineComponent({
          setup() {
            const showImage = ref(false)
            return () =>
              h('div', [
                h(
                  'style',
                  '@keyframes test-exit { to { opacity: 0; } } .animation-test-fallback[data-ending-style] { animation: test-exit 2s; }',
                ),
                h('button', { onClick: () => (showImage.value = true) }, 'Show image'),
                h(Avatar.Root, () => [
                  h(Avatar.Image, {
                    'data-testid': 'image',
                    src: showImage.value ? TRANSPARENT_IMAGE_DATA_URI : undefined,
                  }),
                  h(
                    Avatar.Fallback,
                    { className: 'animation-test-fallback', 'data-testid': 'fallback' },
                    () => 'AC',
                  ),
                ]),
              ])
          },
        })
        const { user } = await render(() => h(Test))

        expect(screen.queryByTestId('image')).toBe(null)
        expect(screen.getByTestId('fallback')).not.toBe(null)

        await user.click(screen.getByText('Show image'))

        // The fallback unmounts once the image reports `loaded` to the root, after the image mounts.
        await waitFor(() => expect(screen.queryByTestId('fallback')).toBe(null))
        expect(screen.queryByTestId('image')).not.toBe(null)
      },
    )

    describe.skipIf(!isJSDOM)('prop: delay', () => {
      it('shows the fallback when the delay has elapsed', async () => {
        vi.useFakeTimers()
        try {
          await render(() =>
            h(Avatar.Root, () => [h(Avatar.Image), h(Avatar.Fallback, { delay: 100 }, () => 'AC')]),
          )
          expect(screen.queryByText('AC')).toBe(null)

          vi.advanceTimersByTime(100)
          await flush()

          expect(screen.queryByText('AC')).not.toBe(null)
        } finally {
          vi.useRealTimers()
        }
      })

      it('shows the fallback immediately when the delay is 0', async () => {
        vi.useFakeTimers()
        try {
          await render(() =>
            h(Avatar.Root, () => [h(Avatar.Image), h(Avatar.Fallback, { delay: 0 }, () => 'AC')]),
          )
          expect(screen.queryByText('AC')).not.toBe(null)
        } finally {
          vi.useRealTimers()
        }
      })
    })
  })
})
