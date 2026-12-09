import { afterEach, describe, expect, it, vi } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry, stripHeader } from '../../scripts/build-registry.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'
import { CarouselItem, type CarouselApi, type useCarousel } from '../../svelte/carousel'
import CarouselProbeFixture from './fixtures/CarouselProbeFixture.svelte'
import CarouselSlidesFixture from './fixtures/CarouselSlidesFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const previous = () => slot('carousel-previous') as HTMLButtonElement
const next = () => slot('carousel-next') as HTMLButtonElement
const control = () => slot('carousel-autoplay-control') as HTMLButtonElement
const disabled = (button: HTMLElement) => button.getAttribute('aria-disabled') === 'true'

type SlidesProps = {
  count?: number
  orientation?: 'horizontal' | 'vertical'
  opts?: Record<string, unknown>
  autoplay?: boolean
}

/** Mounts the slides and returns the API handed out through `setApi`. */
async function mountSlides(props: SlidesProps = {}) {
  let api: CarouselApi | undefined
  await mount(CarouselSlidesFixture, { ...props, setApi: (value) => (api = value) })
  expect(api).toBeDefined()
  return api!
}

function press(key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  return document.querySelectorAll('[data-slot="carousel-item"]')[0].dispatchEvent(event)
}

describe('Carousel', () => {
  it('renders the shared class strings on the headless parts', async () => {
    await mount(CarouselSlidesFixture)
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
    expect(previous().textContent?.trim()).toBe('Previous slide')
    expect(next().textContent?.trim()).toBe('Next slide')
  })

  it('lays the slides out vertically with orientation="vertical"', async () => {
    await mountSlides({ orientation: 'vertical' })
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
    await mountSlides({ opts: { axis: 'y' } })
    expect(slot('carousel-content')!.style.overflowY).toBe('auto')
  })

  it('hands the API to setApi with the value and the page count', async () => {
    const api = await mountSlides()
    expect(api.value).toBe(0)
    expect(api.pageCount).toBe(3)
  })

  it('starts at opts.startIndex', async () => {
    const api = await mountSlides({ opts: { startIndex: 2 } })
    expect(api.value).toBe(2)
  })

  it('disables the previous button at the first slide and the next button at the last', async () => {
    const api = await mountSlides({ count: 2 })
    expect(api.value).toBe(0)
    expect(disabled(previous())).toBe(true)
    expect(disabled(next())).toBe(false)
    await interact(() => api.scrollTo(1))
    expect(disabled(previous())).toBe(false)
    expect(disabled(next())).toBe(true)
  })

  it('moves to the next slide with the next button and back with the previous one', async () => {
    const api = await mountSlides()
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
    const api = await mountSlides({ count: 2, opts: { loop: true } })
    await interact(() => api.scrollTo(1))
    expect(disabled(next())).toBe(false)
    await interact(() => next().click())
    expect(api.value).toBe(0)
  })

  it('calls select listeners when the slide changes and stops after off', async () => {
    const api = await mountSlides()
    const listener = vi.fn()
    api.on('select', listener)
    await interact(() => next().click())
    await Promise.resolve()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith(api)
    api.off('select', listener)
    await interact(() => next().click())
    await Promise.resolve()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  // Shadcn's Carousel moves with ArrowLeft and ArrowRight anywhere in it; here the arrow keys
  // belong to the headless TabList and a focused Viewport (carousel decision 10).
  it('leaves the arrow keys to the page', async () => {
    const api = await mountSlides()
    expect(press('ArrowRight')).toBe(true)
    expect(press('ArrowLeft')).toBe(true)
    expect(api.value).toBe(0)
  })

  it('useCarousel exposes the API and scrollNext inside a Carousel', async () => {
    let context: ReturnType<typeof useCarousel> | undefined
    let api: CarouselApi | undefined
    await mount(CarouselProbeFixture, {
      setApi: (value) => (api = value),
      onContext: (value) => (context = value),
    })
    expect(api).toBeDefined()
    expect(context!.api).toBe(api)
    expect(context!.orientation).toBe('horizontal')
    await interact(() => context!.scrollNext())
    expect(api!.value).toBe(1)
  })

  it('useCarousel throws outside a Carousel', async () => {
    await expect(mount(CarouselItem)).rejects.toThrow(/useCarousel must be used within/)
  })
})

describe('CarouselAutoplayControl', () => {
  it('is named by what pressing it does and toggles the rotation', async () => {
    await mountSlides({ autoplay: true })
    expect(control().getAttribute('aria-label')).toBe('Stop automatic slide show')
    expect(control().className).toContain(styles.carouselAutoplayControlClassName)
    await interact(() => control().click())
    expect(control().getAttribute('aria-label')).toBe('Start automatic slide show')
  })

  it('is not rendered without autoplay', async () => {
    await mountSlides()
    expect(control()).toBeNull()
  })
})

describe('the emitted Svelte carousel item', () => {
  const item = buildRegistry({ entries: registry }).items.svelte!.carousel
  const file = (name: string) =>
    stripHeader(item.files!.find((entry) => entry.target === `@ui/carousel/${name}`)!.content)

  it('depends on the headless package and the button item, with no Embla', () => {
    expect(item.dependencies).toEqual(['@hamur/ui-svelte'])
    expect(item.registryDependencies?.map((url) => url.split('/').pop())).toEqual([
      'utils.json',
      'button.json',
    ])
  })

  it('imports the headless Carousel, the Button item and the class strings from the app', () => {
    expect(file('carousel.svelte')).toContain("from '@hamur/ui-svelte/carousel'")
    expect(file('carousel.svelte')).not.toContain('embla')
    const nextButton = file('carousel-next.svelte')
    expect(nextButton).toContain("import { Button } from '@/components/ui/button'")
    expect(nextButton).not.toContain('../../styles/')
    expect(file('index.ts')).toContain("carouselButtonClassName = 'absolute touch-manipulation")
  })
})
