import { defineComponent, h, nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'
import {
  Carousel,
  CarouselAutoplayControl,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  useCarousel,
  type CarouselApi,
} from '../../vue/carousel'
import { mount, unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

function slides(
  props: {
    count?: number
    orientation?: 'horizontal' | 'vertical'
    opts?: Record<string, unknown>
    onInitApi?: (api: CarouselApi) => void
  } = {},
) {
  const { count = 3, ...rest } = props
  return h(Carousel, { 'aria-label': 'Slides', ...rest, class: 'mt-7' }, () => [
    h(CarouselContent, { class: 'mt-6' }, () =>
      Array.from({ length: count }, (_, index) =>
        h(CarouselItem, { key: index, class: 'mt-5' }, () => `Slide ${index + 1}`),
      ),
    ),
    h(CarouselPrevious),
    h(CarouselNext),
  ])
}

const previous = () => slot('carousel-previous') as HTMLButtonElement
const next = () => slot('carousel-next') as HTMLButtonElement
const disabled = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true'

/** Renders the slides and returns the API handed out through `init-api`. */
async function renderSlides(props: Parameters<typeof slides>[0] = {}) {
  let api: CarouselApi | undefined
  await render(() => slides({ ...props, onInitApi: (value) => (api = value) }))
  await nextTick()
  expect(api).toBeDefined()
  return api!
}

async function interact(action: () => void) {
  action()
  await nextTick()
  await nextTick()
}

function press(key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  return document.querySelectorAll('[data-slot="carousel-item"]')[0].dispatchEvent(event)
}

describe('Carousel', () => {
  it('renders the shared class strings on the headless parts', async () => {
    await render(() => slides())
    const root = slot('carousel')!
    expect(root.getAttribute('role')).toBe('region')
    expect(root.getAttribute('aria-roledescription')).toBe('carousel')
    expect(root.className).toBe(cn(styles.carouselClassName, 'mt-7'))
    const viewport = slot('carousel-content')!
    expect(viewport.className).toBe(
      cn(styles.carouselViewportClassName, styles.carouselContentHorizontalClassName, 'mt-6'),
    )
    expect(viewport.style.overflowX).toBe('auto')
    const item = slot('carousel-item')!
    expect(item.getAttribute('role')).toBe('group')
    expect(item.getAttribute('aria-roledescription')).toBe('slide')
    expect(item.getAttribute('aria-label')).toBe('1 of 3')
    expect(item.className).toBe(
      cn(styles.carouselItemClassName, styles.carouselItemHorizontalClassName, 'mt-5'),
    )
    expect(previous().tagName).toBe('BUTTON')
    expect(previous().className).toBe(
      cn(
        buttonVariants({ variant: 'outline', size: 'icon-sm' }),
        styles.carouselButtonClassName,
        styles.carouselPreviousHorizontalClassName,
      ),
    )
    expect(next().className).toBe(
      cn(
        buttonVariants({ variant: 'outline', size: 'icon-sm' }),
        styles.carouselButtonClassName,
        styles.carouselNextHorizontalClassName,
      ),
    )
    expect(previous().textContent).toBe('Previous slide')
    expect(next().textContent).toBe('Next slide')
  })

  it('lays the slides out vertically with orientation="vertical"', async () => {
    await renderSlides({ orientation: 'vertical' })
    expect(slot('carousel-content')!.className).toBe(
      cn(styles.carouselViewportClassName, styles.carouselContentVerticalClassName, 'mt-6'),
    )
    expect(slot('carousel-content')!.style.overflowY).toBe('auto')
    expect(slot('carousel-item')!.className).toBe(
      cn(styles.carouselItemClassName, styles.carouselItemVerticalClassName, 'mt-5'),
    )
    expect(previous().className).toContain(styles.carouselPreviousVerticalClassName)
    expect(next().className).toContain(styles.carouselNextVerticalClassName)
  })

  it('maps opts.axis onto the orientation unless orientation is given', async () => {
    await render(() => slides({ opts: { axis: 'y' } }))
    expect(slot('carousel-content')!.style.overflowY).toBe('auto')
  })

  it('emits init-api with the value and the page count', async () => {
    const api = await renderSlides()
    expect(api.value).toBe(0)
    expect(api.pageCount).toBe(3)
  })

  it('starts at opts.startIndex', async () => {
    const api = await renderSlides({ opts: { startIndex: 2 } })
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

  it('wraps from the last slide to the first with opts.loop', async () => {
    const api = await renderSlides({ count: 2, opts: { loop: true } })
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

  it('useCarousel exposes the API and scrollNext inside a Carousel', async () => {
    let context: ReturnType<typeof useCarousel> | undefined
    const Probe = defineComponent({
      setup() {
        context = useCarousel()
        return () => null
      },
    })
    let api: CarouselApi | undefined
    await render(() =>
      h(
        Carousel,
        { 'aria-label': 'Probe', onInitApi: (value: CarouselApi) => (api = value) },
        () => [
          h(CarouselContent, null, () => [
            h(CarouselItem, null, () => '1'),
            h(CarouselItem, null, () => '2'),
          ]),
          h(Probe),
        ],
      ),
    )
    await nextTick()
    expect(context!.api).toBe(api)
    expect(context!.orientation).toBe('horizontal')
    await interact(() => context!.scrollNext())
    expect(api!.value).toBe(1)
  })

  it('useCarousel throws outside a Carousel', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(() => mount(() => h(CarouselItem))).toThrow(/useCarousel must be used within/)
    warn.mockRestore()
  })
})

const control = () => slot('carousel-autoplay-control') as HTMLButtonElement

describe('CarouselAutoplayControl', () => {
  it('is named by what pressing it does and toggles the rotation', async () => {
    await render(() =>
      h(Carousel, { 'aria-label': 'Playing', autoplay: true }, () => [
        h(CarouselContent, null, () => [
          h(CarouselItem, null, () => '1'),
          h(CarouselItem, null, () => '2'),
        ]),
        h(CarouselAutoplayControl),
      ]),
    )
    expect(control().getAttribute('aria-label')).toBe('Stop automatic slide show')
    expect(control().className).toContain(styles.carouselAutoplayControlClassName)
    await interact(() => control().click())
    expect(control().getAttribute('aria-label')).toBe('Start automatic slide show')
  })

  it('is not rendered without autoplay', async () => {
    await render(() =>
      h(Carousel, { 'aria-label': 'Still' }, () => [
        h(CarouselContent, null, () => [h(CarouselItem, null, () => '1')]),
        h(CarouselAutoplayControl),
      ]),
    )
    expect(control()).toBeNull()
  })
})
