import { Component, signal, viewChild } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AvatarFallback, AvatarImage, AvatarRoot } from '../src/avatar'
import type {
  AvatarFallbackState,
  AvatarImageState,
  AvatarRootState,
  ImageLoadingStatus,
} from '../src/avatar'
import { flush, render, screen } from './helpers'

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

function mockImages(complete: boolean) {
  const Original = window.Image
  const images: MockImage[] = []
  window.Image = function MockImageConstructor() {
    let src = ''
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
        if (complete) {
          image.complete = true
          image.naturalWidth = 10
        }
      },
      srcset: '',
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

describe('Avatar idioms', () => {
  let restore: (() => void) | undefined
  afterEach(() => {
    restore?.()
    vi.useRealTimers()
  })

  it('loads: the image is shown, the fallback goes, loading then loaded is reported', async () => {
    const images = mockImages(false)
    restore = images.restore
    const statuses: ImageLoadingStatus[] = []
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot data-testid="root">
        <img hamurAvatarImage src="a.png" data-testid="image" (loadingStatusChange)="log($event)" />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      log = (status: ImageLoadingStatus) => statuses.push(status)
    }
    await render(Host)
    expect(screen.queryByTestId('image')).toBe(null)
    expect(screen.getByTestId('fallback')).toBeInTheDocument()
    expect(statuses).toEqual(['loading'])
    images.images[0].complete = true
    images.images[0].naturalWidth = 10
    images.images[0].onload?.()
    await flush()
    expect(screen.getByTestId('image')).toHaveAttribute('src', 'a.png')
    expect(screen.queryByTestId('fallback')).toBe(null)
    expect(statuses).toEqual(['loading', 'loaded'])
  })

  it('fails: an error at once without a source, and after a failed load', async () => {
    const images = mockImages(false)
    restore = images.restore
    const statuses: ImageLoadingStatus[] = []
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <img
          hamurAvatarImage
          [src]="src()"
          data-testid="image"
          (loadingStatusChange)="log($event)"
        />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      src = signal<string | undefined>(undefined)
      log = (status: ImageLoadingStatus) => statuses.push(status)
    }
    const { component } = await render(Host)
    expect(statuses).toEqual(['error'])
    expect(screen.queryByTestId('image')).toBe(null)
    expect(screen.getByTestId('fallback')).toBeInTheDocument()
    component.src.set('b.png')
    await flush()
    expect(images.images).toHaveLength(1)
    expect(statuses).toEqual(['error', 'loading'])
  })

  it('a new source mid-load preloads again and the old load is ignored', async () => {
    const images = mockImages(false)
    restore = images.restore
    const src = signal('first.png')
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <img hamurAvatarImage [src]="src()" data-testid="image" />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      src = src
    }
    await render(Host)
    expect(images.images).toHaveLength(1)
    src.set('second.png')
    await flush()
    expect(images.images).toHaveLength(2)
    expect(images.images[1].src).toBe('second.png')
    images.images[0].complete = true
    images.images[0].naturalWidth = 10
    images.images[0].onload?.()
    await flush()
    expect(screen.queryByTestId('image')).toBe(null)
    images.images[1].complete = true
    images.images[1].naturalWidth = 10
    images.images[1].onload?.()
    await flush()
    expect(screen.getByTestId('image')).toHaveAttribute('src', 'second.png')
  })

  it('the fallback shows after its delay and stays shown; a fallback without an image shows', async () => {
    vi.useFakeTimers()
    const images = mockImages(false)
    restore = images.restore
    const delay = signal(100)
    @Component({
      imports: [AvatarRoot, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <span hamurAvatarFallback [delay]="delay()" data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      delay = delay
    }
    await render(Host)
    expect(screen.queryByTestId('fallback')).toBe(null)
    await vi.advanceTimersByTimeAsync(99)
    await flush()
    expect(screen.queryByTestId('fallback')).toBe(null)
    await vi.advanceTimersByTimeAsync(1)
    await flush()
    expect(screen.getByTestId('fallback')).toBeInTheDocument()
    delay.set(0)
    await flush()
    expect(screen.getByTestId('fallback')).toBeInTheDocument()
  })

  it('an unmounted image brings the fallback back', async () => {
    const images = mockImages(true)
    restore = images.restore
    const show = signal(true)
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        @if (show()) {
          <img hamurAvatarImage src="a.png" data-testid="image" />
        }
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      show = show
    }
    await render(Host)
    expect(screen.queryByTestId('fallback')).toBe(null)
    show.set(false)
    await flush()
    expect(screen.getByTestId('fallback')).toBeInTheDocument()
    show.set(true)
    await flush()
    expect(screen.getByTestId('image')).toBeInTheDocument()
    expect(screen.queryByTestId('fallback')).toBe(null)
  })

  it('keepMounted: the element, its data attributes, (load) and (error) events, a source change', async () => {
    const images = mockImages(false)
    restore = images.restore
    const statuses: ImageLoadingStatus[] = []
    const loads = vi.fn()
    const src = signal('a.png')
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot data-testid="root">
        <img
          hamurAvatarImage
          keepMounted
          [src]="src()"
          data-testid="image"
          (load)="loads()"
          (loadingStatusChange)="log($event)"
        />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      src = src
      loads = loads
      log = (status: ImageLoadingStatus) => statuses.push(status)
    }
    await render(Host)
    const image = screen.getByTestId('image')
    expect(images.images).toHaveLength(0)
    expect(image).toHaveAttribute('data-loading')
    expect(image).toHaveAttribute('aria-hidden', 'true')
    image.dispatchEvent(new Event('error'))
    await flush()
    expect(image).toHaveAttribute('data-error')
    expect(statuses).toEqual(['loading', 'error'])
    image.dispatchEvent(new Event('load'))
    await flush()
    expect(loads).toHaveBeenCalledTimes(1)
    expect(image).not.toHaveAttribute('data-error')
    expect(image).not.toHaveAttribute('aria-hidden')
    expect(statuses).toEqual(['loading', 'error', 'loaded'])
    src.set('b.png')
    await flush()
    expect(image).toHaveAttribute('src', 'b.png')
  })

  it('className and styleFn are functions of each part state; exportAs gives the status members', async () => {
    const images = mockImages(true)
    restore = images.restore
    @Component({
      imports: [AvatarRoot, AvatarImage],
      template: `<span
        hamurAvatarRoot
        #root="hamurAvatarRoot"
        data-testid="root"
        [className]="rootClass"
        [styleFn]="rootStyle"
      >
        <img
          hamurAvatarImage
          #image="hamurAvatarImage"
          src="a.png"
          data-testid="image"
          [className]="imageClass"
        />
        <output data-testid="out"
          >{{ root.state().imageLoadingStatus }}|{{ root.imageLoadingStatus() }}|{{
            image.imageLoadingStatus()
          }}</output
        >
      </span>`,
    })
    class Host {
      rootClass = (state: AvatarRootState) => `root-${state.imageLoadingStatus}`
      rootStyle = (state: AvatarRootState) => ({
        color: state.imageLoadingStatus === 'loaded' ? 'red' : 'blue',
      })
      imageClass = (state: AvatarImageState) => `image-${state.imageLoadingStatus}`
    }
    await render(Host)
    expect(screen.getByTestId('root')).toHaveClass('root-loaded')
    expect(screen.getByTestId('root').style.color).toBe('red')
    expect(screen.getByTestId('image')).toHaveClass('image-loaded')
    expect(screen.getByTestId('out')).toHaveTextContent('loaded|loaded|loaded')
  })

  it('the fallback state carries the status; the part states are typed', async () => {
    const images = mockImages(false)
    restore = images.restore
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <img hamurAvatarImage src="a.png" />
        <span hamurAvatarFallback [className]="cls" data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      cls = (state: AvatarFallbackState) => `fallback-${state.imageLoadingStatus}`
    }
    await render(Host)
    expect(screen.getByTestId('fallback')).toHaveClass('fallback-loading')
  })

  it('native attributes and a template event reach the element', async () => {
    const images = mockImages(true)
    restore = images.restore
    const clicks = vi.fn()
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span
        hamurAvatarRoot
        id="r"
        aria-label="Ada"
        (click)="clicks()"
        data-testid="root"
      >
        <img hamurAvatarImage src="a.png" alt="Ada" id="i" title="t" data-testid="image" />
      </span>`,
    })
    class Host {
      clicks = clicks
    }
    const { user } = await render(Host)
    expect(screen.getByTestId('root')).toHaveAttribute('id', 'r')
    expect(screen.getByTestId('root')).toHaveAttribute('aria-label', 'Ada')
    expect(screen.getByTestId('image')).toHaveAttribute('alt', 'Ada')
    expect(screen.getByTestId('image')).toHaveAttribute('id', 'i')
    expect(screen.getByTestId('image')).toHaveAttribute('title', 't')
    await user.click(screen.getByTestId('root'))
    expect(clicks).toHaveBeenCalledTimes(1)
  })

  it('setImageLoadingStatus on the root writes the status; crossOrigin takes null', async () => {
    const images = mockImages(false)
    restore = images.restore
    @Component({
      imports: [AvatarRoot, AvatarImage, AvatarFallback],
      template: `<span hamurAvatarRoot>
        <img hamurAvatarImage [src]="'a.png'" [crossOrigin]="null" data-testid="image" />
        <span hamurAvatarFallback data-testid="fallback">AC</span>
      </span>`,
    })
    class Host {
      readonly root = viewChild.required(AvatarRoot)
    }
    const { component } = await render(Host)
    expect(component.root().imageLoadingStatus()).toBe('loading')
    component.root().setImageLoadingStatus('loaded')
    await flush()
    expect(component.root().imageLoadingStatus()).toBe('loaded')
    expect(screen.queryByTestId('fallback')).toBe(null)
    expect(images.images[0].crossOrigin).toBe(null)
  })
})
