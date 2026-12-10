import { Component, signal } from '@angular/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AvatarFallback, AvatarImage, AvatarRoot } from '../src/avatar'
import type { ImageLoadingStatus } from '../src/avatar'
import { flush, isJSDOM, render, screen, waitFor } from './helpers'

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

/** A `window.Image` that is complete as soon as it has a source, like a cached image. */
function mockImageLoading({ completeOnSet = true, naturalWidth = 100 } = {}) {
  const Original = window.Image
  const images: MockImage[] = []
  window.Image = function MockImageConstructor() {
    let src = ''
    let srcset = ''
    const image: MockImage = {
      complete: false,
      naturalWidth: 0,
      onload: null,
      onerror: null,
      referrerPolicy: '',
      crossOrigin: null,
      sizes: '',
      get src() {
        return src
      },
      set src(value: string) {
        src = value
        if (completeOnSet) {
          image.complete = true
          image.naturalWidth = naturalWidth
        }
      },
      get srcset() {
        return srcset
      },
      set srcset(value: string) {
        srcset = value
        if (completeOnSet) {
          image.complete = true
          image.naturalWidth = naturalWidth
        }
      },
    }
    images.push(image)
    return image
  } as unknown as typeof window.Image
  return {
    images,
    restore() {
      window.Image = Original
    },
  }
}

describe('Avatar smoke', () => {
  let restoreImage: () => void

  beforeEach(() => {
    restoreImage = mockImageLoading().restore
  })

  afterEach(() => {
    restoreImage()
  })

  it('renders the image and no fallback once the image loaded', async () => {
    const statuses: ImageLoadingStatus[] = []
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot data-testid="root">
        <img
          hamurAvatarImage
          src="avatar.png"
          data-testid="image"
          (loadingStatusChange)="statuses.push($event)"
        />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      statuses = statuses
    }
    await render(Host)
    const image = screen.getByTestId('image')
    expect(image.isConnected).toBe(true)
    expect(image).toHaveAttribute('src', 'avatar.png')
    expect(screen.queryByTestId('fallback')).toBe(null)
    expect(screen.getByTestId('root')).not.toHaveAttribute('data-image-loading-status')
    expect(statuses).toEqual(['loaded'])
  })

  it('shows the fallback while there is no image, after the delay', async () => {
    restoreImage()
    const imageMock = mockImageLoading({ completeOnSet: false })
    restoreImage = imageMock.restore
    vi.useFakeTimers()
    try {
      @Component({
        imports: [AvatarRoot, AvatarImage, AvatarFallback],
        template: `<span hamurAvatarRoot>
            <img hamurAvatarImage src="avatar.png" data-testid="image" />
            <span hamurAvatarFallback [delay]="100" data-testid="fallback">AC</span>
          </span>
          <span hamurAvatarRoot>
            <span hamurAvatarFallback data-testid="now">NOW</span>
          </span>`,
      })
      class Host {}
      await render(Host)
      expect(screen.queryByTestId('image')).toBe(null)
      expect(screen.queryByTestId('fallback')).toBe(null)
      expect(screen.getByTestId('now')).toHaveTextContent('NOW')
      await vi.advanceTimersByTimeAsync(100)
      await flush()
      expect(screen.getByTestId('fallback')).toHaveTextContent('AC')
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the fallback when the image fails and mounts the image when it loads', async () => {
    restoreImage()
    const imageMock = mockImageLoading({ completeOnSet: false })
    restoreImage = imageMock.restore
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <img hamurAvatarImage src="avatar.png" data-testid="image" />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('fallback')).toBeInTheDocument()
    expect(screen.queryByTestId('image')).toBe(null)
    imageMock.images[0].complete = true
    imageMock.images[0].naturalWidth = 10
    imageMock.images[0].onload?.()
    await flush()
    expect(screen.getByTestId('image')).toBeInTheDocument()
    expect(screen.queryByTestId('fallback')).toBe(null)
  })

  it('keepMounted keeps the element, hides it from AT, and follows its load event', async () => {
    restoreImage()
    const imageMock = mockImageLoading({ completeOnSet: false })
    restoreImage = imageMock.restore
    const statuses: ImageLoadingStatus[] = []
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <img
          hamurAvatarImage
          keepMounted
          src="avatar.png"
          data-testid="image"
          (loadingStatusChange)="statuses.push($event)"
        />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      statuses = statuses
    }
    await render(Host)
    const image = screen.getByTestId('image')
    expect(imageMock.images).toHaveLength(0)
    expect(image).toHaveAttribute('src', 'avatar.png')
    expect(image).toHaveAttribute('aria-hidden', 'true')
    expect(image).toHaveAttribute('data-loading')
    expect(screen.getByTestId('fallback')).toBeInTheDocument()
    image.dispatchEvent(new Event('load'))
    await flush()
    expect(image).not.toHaveAttribute('aria-hidden')
    expect(image).not.toHaveAttribute('data-loading')
    expect(screen.queryByTestId('fallback')).toBe(null)
    expect(statuses).toEqual(['loading', 'loaded'])
  })

  it('passes native image props to the preloaded image and the rendered one', async () => {
    @Component({
      imports: [AvatarRoot, AvatarImage],
      template: `<span hamurAvatarRoot>
        <img
          hamurAvatarImage
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
          sizes="48px"
          src="avatar.png"
          srcSet="avatar.png 1x, avatar@2x.png 2x"
          data-testid="image"
        />
      </span>`,
    })
    class Host {}
    await render(Host)
    const image = screen.getByTestId('image')
    expect(image).toHaveAttribute('crossorigin', 'anonymous')
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(image).toHaveAttribute('sizes', '48px')
    expect(image).toHaveAttribute('srcset', 'avatar.png 1x, avatar@2x.png 2x')
  })

  it('does not report loaded again when src swaps between loaded images', async () => {
    const statuses: ImageLoadingStatus[] = []
    const src = signal('first.png')
    @Component({
      imports: [AvatarRoot, AvatarImage],
      template: `<span hamurAvatarRoot>
        <img
          hamurAvatarImage
          [src]="src()"
          data-testid="image"
          (loadingStatusChange)="statuses.push($event)"
        />
      </span>`,
    })
    class Host {
      src = src
      statuses = statuses
    }
    await render(Host)
    expect(screen.getByTestId('image')).toHaveAttribute('src', 'first.png')
    expect(statuses).toEqual(['loaded'])
    statuses.length = 0

    src.set('second.png')
    await flush()

    expect(screen.getByTestId('image')).toHaveAttribute('src', 'second.png')
    expect(statuses).toEqual([])
  })

  it('renders an empty alt by default and keeps a given one', async () => {
    @Component({
      imports: [AvatarRoot, AvatarImage],
      template: `<span hamurAvatarRoot>
        <img hamurAvatarImage src="a.png" data-testid="default" />
        <img hamurAvatarImage src="b.png" alt="Ada" data-testid="named" />
      </span>`,
    })
    class Host {}
    await render(Host)
    expect(screen.getByTestId('default')).toHaveAttribute('alt', '')
    expect(screen.getByTestId('named')).toHaveAttribute('alt', 'Ada')
  })

  it('does not set the source on the element until the image is shown', async () => {
    restoreImage()
    const imageMock = mockImageLoading({ completeOnSet: false })
    restoreImage = imageMock.restore
    @Component({
      imports: [AvatarRoot, AvatarImage],
      template: `<span hamurAvatarRoot>
        <img hamurAvatarImage src="avatar.png" />
      </span>`,
    })
    class Host {}
    const { container } = await render(Host)
    expect(container.querySelector('img')).toBe(null)
    expect(container.querySelector('[src]')).toBe(null)
    expect(imageMock.images).toHaveLength(1)
    expect(imageMock.images[0].src).toBe('avatar.png')
  })

  // Translated from AvatarFallback.test.tsx, which stubs upstream's `useImageLoadingStatus` hook.
  describe('translated from AvatarFallback.test.tsx', () => {
    it('should not render the children if the image loaded', async () => {
      @Component({
        imports: [AvatarRoot, AvatarImage, AvatarFallback],
        template: `<span hamurAvatarRoot>
          <img hamurAvatarImage src="avatar.png" />
          <span hamurAvatarFallback data-testid="fallback"></span>
        </span>`,
      })
      class Host {}
      await render(Host)
      await waitFor(() => {
        expect(screen.queryByTestId('fallback')).toBe(null)
      })
    })

    it.skipIf(!isJSDOM)('shows the fallback when a loaded image is unmounted', async () => {
      const showImage = signal(true)
      @Component({
        imports: [AvatarRoot, AvatarImage, AvatarFallback],
        template: `<div>
          <button (click)="showImage.set(false)">Hide image</button>
          <span hamurAvatarRoot>
            @if (showImage()) {
              <img hamurAvatarImage src="avatar.png" data-testid="image" />
            }
            <span hamurAvatarFallback data-testid="fallback">AC</span>
          </span>
        </div>`,
      })
      class Host {
        showImage = showImage
      }
      const { user } = await render(Host)
      await waitFor(() => {
        expect(screen.queryByTestId('fallback')).toBe(null)
      })
      expect(screen.getByTestId('image')).not.toBe(null)
      await user.click(screen.getByText('Hide image'))
      await waitFor(() => {
        expect(screen.getByTestId('fallback')).not.toBe(null)
      })
      expect(screen.queryByTestId('image')).toBe(null)
    })
  })

  describe.skipIf(isJSDOM)('translated regression from AvatarFallback.test.tsx', () => {
    it('keeps only one of image or fallback mounted when switching to image', async () => {
      ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = false
      const src = signal<string | undefined>(undefined)
      @Component({
        imports: [AvatarRoot, AvatarImage, AvatarFallback],
        template: `<div>
          <style>
            @keyframes test-exit {
              to {
                opacity: 0;
              }
            }
            .animation-test-fallback[data-ending-style] {
              animation: test-exit 2s;
            }
          </style>
          <button (click)="src.set('avatar.png')">Show image</button>
          <span hamurAvatarRoot>
            <img hamurAvatarImage [src]="src()" data-testid="image" />
            <span hamurAvatarFallback class="animation-test-fallback" data-testid="fallback">
              AC
            </span>
          </span>
        </div>`,
      })
      class Host {
        src = src
      }
      const { user } = await render(Host)
      expect(screen.queryByTestId('image')).toBe(null)
      expect(screen.getByTestId('fallback')).not.toBe(null)
      await user.click(screen.getByText('Show image'))
      // The fallback unmounts once the image reports `loaded` to the root, after the image mounts.
      await waitFor(() => {
        expect(screen.queryByTestId('fallback')).toBe(null)
      })
      expect(screen.queryByTestId('image')).not.toBe(null)
    })
  })

  it('throws when a part is outside Avatar.Root', async () => {
    @Component({
      imports: [AvatarFallback],
      template: `<span hamurAvatarFallback>AC</span>`,
    })
    class Host {}
    await expect(render(Host)).rejects.toThrow(/AvatarRootContext is missing/)
  })
})
