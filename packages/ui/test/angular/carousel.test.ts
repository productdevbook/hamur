import { Component, Directive, signal } from '@angular/core'
import type { Type } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  Carousel,
  CarouselAutoplayControl,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  useCarousel,
  type CarouselApi,
} from '../../angular/carousel/carousel.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  Carousel,
  CarouselAutoplayControl,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
]

let hosts = 0

/** The React test's `<Slides count orientation setApi />`: `count` slides with the two buttons. */
function slides(
  options: {
    count?: number
    orientation?: 'horizontal' | 'vertical'
    loop?: boolean
    defaultValue?: number
    autoplay?: boolean
  } = {},
) {
  const count = options.count ?? 3
  const orientation = options.orientation ?? 'horizontal'
  const items = Array.from(
    { length: count },
    (_, index) => `<div uiCarouselItem [class]="'mt-5'">Slide ${index + 1}</div>`,
  ).join('')
  hosts += 1
  return Component({
    selector: `ui-slides-${hosts}`,
    imports: parts,
    template: `
      <div
        uiCarousel
        aria-label="Slides"
        [orientation]="'${orientation}'"
        [loop]="${options.loop ?? false}"
        [defaultValue]="${options.defaultValue ?? 0}"
        [autoplay]="${options.autoplay ?? false}"
        [actionsRef]="actions"
        (setApi)="api = $event"
        [class]="'mt-7'"
      >
        <div uiCarouselContent [class]="'mt-6'">${items}</div>
        <button uiCarouselPrevious></button>
        <button uiCarouselNext></button>
        <button uiCarouselAutoplayControl></button>
      </div>
    `,
  })(
    class {
      api: CarouselApi | undefined
      actions = { current: null }
    },
  ) as Type<{ api: CarouselApi | undefined }>
}

const previous = () => slot('carousel-previous') as HTMLButtonElement
const next = () => slot('carousel-next') as HTMLButtonElement
const control = () => slot('carousel-autoplay-control') as HTMLButtonElement
const disabled = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true'

/** Renders the slides and returns the API emitted through `(setApi)`. */
async function renderSlides(options: Parameters<typeof slides>[0] = {}) {
  const { component } = await render(slides(options))
  await flush()
  expect(component.api).toBeDefined()
  return component.api!
}

async function interact(action: () => void) {
  action()
  await flush()
}

function press(key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  return document.querySelectorAll('[data-slot="carousel-item"]')[0].dispatchEvent(event)
}

describe('Carousel', () => {
  it('renders the shared class strings on the headless parts', async () => {
    await render(slides())
    const root = slot('carousel')!
    expect(root.getAttribute('role')).toBe('region')
    expect(root.getAttribute('aria-roledescription')).toBe('carousel')
    expect(classes(root)).toEqual(classesOf(cn(styles.carouselClassName, 'mt-7')))
    const viewport = slot('carousel-content')!
    expect(classes(viewport)).toEqual(
      classesOf(
        cn(styles.carouselViewportClassName, styles.carouselContentHorizontalClassName, 'mt-6'),
      ),
    )
    expect(viewport.style.overflowX).toBe('auto')
    const item = slot('carousel-item')!
    expect(item.getAttribute('role')).toBe('group')
    expect(item.getAttribute('aria-roledescription')).toBe('slide')
    expect(item.getAttribute('aria-label')).toBe('1 of 3')
    expect(item.parentElement).toBe(viewport)
    expect(classes(item)).toEqual(
      classesOf(cn(styles.carouselItemClassName, styles.carouselItemHorizontalClassName, 'mt-5')),
    )
    expect(classes(previous())).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'outline', size: 'icon-sm' }),
          styles.carouselButtonClassName,
          styles.carouselPreviousHorizontalClassName,
        ),
      ),
    )
    expect(classes(next())).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'outline', size: 'icon-sm' }),
          styles.carouselButtonClassName,
          styles.carouselNextHorizontalClassName,
        ),
      ),
    )
    expect(previous().textContent).toBe('Previous slide')
    expect(next().textContent).toBe('Next slide')
    expect(classes(previous().querySelector('svg')!)).toEqual(
      classesOf(styles.carouselButtonIconClassName),
    )
  })

  it('lays the slides out vertically with orientation="vertical"', async () => {
    await renderSlides({ orientation: 'vertical' })
    expect(classes(slot('carousel-content')!)).toEqual(
      classesOf(
        cn(styles.carouselViewportClassName, styles.carouselContentVerticalClassName, 'mt-6'),
      ),
    )
    expect(slot('carousel-content')!.style.overflowY).toBe('auto')
    expect(classes(slot('carousel-item')!)).toEqual(
      classesOf(cn(styles.carouselItemClassName, styles.carouselItemVerticalClassName, 'mt-5')),
    )
    expect(classes(previous())).toEqual(
      expect.arrayContaining(classesOf(styles.carouselPreviousVerticalClassName)),
    )
    expect(classes(next())).toEqual(
      expect.arrayContaining(classesOf(styles.carouselNextVerticalClassName)),
    )
    expect(previous().classList).not.toContain('-left-12')
  })

  it('emits the API through setApi with the value and the page count', async () => {
    const api = await renderSlides()
    expect(api.value).toBe(0)
    expect(api.pageCount).toBe(3)
  })

  it('starts at defaultValue', async () => {
    const api = await renderSlides({ defaultValue: 2 })
    expect(api.value).toBe(2)
  })

  it('disables the previous button at the first slide and the next button at the last', async () => {
    const api = await renderSlides({ count: 2 })
    expect(api.value).toBe(0)
    expect(disabled(previous())).toBe(true)
    expect(disabled(next())).toBe(false)
    await interact(() => api.scrollTo(1))
    expect(disabled(previous())).toBe(false)
    expect(disabled(next())).toBe(true)
  })

  it('moves to the next slide with the next button and back with the previous one', async () => {
    const api = await renderSlides()
    expect(api.value).toBe(0)
    await interact(() => next().click())
    expect(api.value).toBe(1)
    expect(disabled(previous())).toBe(false)
    await interact(() => next().click())
    expect(api.value).toBe(2)
    expect(disabled(next())).toBe(true)
    await interact(() => previous().click())
    expect(api.value).toBe(1)
    expect(disabled(next())).toBe(false)
  })

  it('wraps from the last slide to the first with loop', async () => {
    const api = await renderSlides({ count: 2, loop: true })
    await interact(() => api.scrollTo(1))
    expect(disabled(next())).toBe(false)
    await interact(() => next().click())
    expect(api.value).toBe(0)
  })

  it('calls select listeners when the slide changes and stops after off', async () => {
    const api = await renderSlides()
    const listener = vi.fn()
    api.on('select', listener)
    await interact(() => next().click())
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith(api)
    api.off('select', listener)
    await interact(() => next().click())
    expect(listener).toHaveBeenCalledTimes(1)
  })

  // Shadcn's Carousel moves with ArrowLeft and ArrowRight anywhere in it; here the arrow keys
  // belong to the headless TabList and a focused Viewport (carousel decision 10).
  it('leaves the arrow keys to the page', async () => {
    const api = await renderSlides()
    expect(press('ArrowRight')).toBe(true)
    expect(press('ArrowLeft')).toBe(true)
    expect(api.value).toBe(0)
  })

  it('follows orientation when it changes', async () => {
    const orientation = signal<'horizontal' | 'vertical'>('horizontal')
    @Component({
      selector: 'ui-carousel-axis',
      imports: parts,
      template: `
        <div uiCarousel aria-label="Axis" [orientation]="orientation()">
          <div uiCarouselContent>
            <div uiCarouselItem>1</div>
            <div uiCarouselItem>2</div>
          </div>
        </div>
      `,
    })
    class Host {
      readonly orientation = orientation
    }
    await render(Host)
    expect(slot('carousel-content')!.style.overflowX).toBe('auto')
    orientation.set('vertical')
    await flush()
    expect(slot('carousel-content')!.style.overflowY).toBe('auto')
    expect(classes(slot('carousel-content')!)).toEqual(
      expect.arrayContaining(classesOf(styles.carouselContentVerticalClassName)),
    )
  })

  it('useCarousel exposes the API and scrollNext inside a Carousel', async () => {
    let context: ReturnType<typeof useCarousel> | undefined
    @Directive({ selector: '[probe]' })
    class Probe {
      readonly carousel = (context = useCarousel())
    }
    @Component({
      selector: 'ui-carousel-probe',
      imports: [...parts, Probe],
      template: `
        <div uiCarousel aria-label="Probe" [actionsRef]="actions" (setApi)="api = $event">
          <div uiCarouselContent>
            <div uiCarouselItem>1</div>
            <div uiCarouselItem>2</div>
          </div>
          <span probe></span>
        </div>
      `,
    })
    class Host {
      api: CarouselApi | undefined
      actions = { current: null }
    }
    const { component } = await render(Host)
    await flush()
    expect(component.api).toBeDefined()
    expect(context!.api).toBe(component.api)
    expect(context!.orientation()).toBe('horizontal')
    await interact(() => context!.scrollNext())
    expect(component.api!.value).toBe(1)
  })

  // The headless Slide, a host directive created before the item's own fields, throws first.
  it('a part throws outside a Carousel', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    @Component({
      selector: 'ui-carousel-orphan',
      imports: [CarouselItem],
      template: `<div uiCarouselItem></div>`,
    })
    class Orphan {}
    await expect(render(Orphan)).rejects.toThrow(/Carousel parts must be placed within/)
    error.mockRestore()
  })
})

describe('useCarousel', () => {
  it('throws outside a Carousel', async () => {
    @Directive({ selector: '[lone]' })
    class Lone {
      readonly carousel = useCarousel()
    }
    @Component({
      selector: 'ui-carousel-lone',
      imports: [Lone],
      template: `<span lone></span>`,
    })
    class Host {}
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(render(Host)).rejects.toThrow(/useCarousel must be used within/)
    error.mockRestore()
  })
})

describe('CarouselAutoplayControl', () => {
  it('is named by what pressing it does and toggles the rotation', async () => {
    await render(slides({ autoplay: true }))
    await flush()
    expect(control().textContent?.trim()).toBe('Stop automatic slide show')
    expect(classes(control())).toEqual(
      expect.arrayContaining(classesOf(styles.carouselAutoplayControlClassName)),
    )
    await interact(() => control().click())
    expect(control().textContent?.trim()).toBe('Start automatic slide show')
  })

  it('is not rendered without autoplay', async () => {
    await render(slides())
    await flush()
    expect(control()).toBeNull()
  })
})
