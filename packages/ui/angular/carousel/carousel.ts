import { Component, Directive, computed, inject, input, output, viewChild } from '@angular/core'
import {
  CarouselAutoplayControl as CarouselAutoplayControlPrimitive,
  CarouselNext as CarouselNextPrimitive,
  CarouselPrevious as CarouselPreviousPrimitive,
  CarouselRoot as CarouselRootPrimitive,
  CarouselSlide as CarouselSlidePrimitive,
  CarouselTab as CarouselTabPrimitive,
  CarouselTabList as CarouselTabListPrimitive,
  CarouselValue as CarouselValuePrimitive,
  CarouselViewport as CarouselViewportPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/carousel'
import {
  carouselAutoplayControlClassName,
  carouselButtonClassName,
  carouselButtonIconClassName,
  carouselButtonLabelClassName,
  carouselClassName,
  carouselContentHorizontalClassName,
  carouselContentVerticalClassName,
  carouselItemClassName,
  carouselItemHorizontalClassName,
  carouselItemVerticalClassName,
  carouselNextHorizontalClassName,
  carouselNextVerticalClassName,
  carouselPreviousHorizontalClassName,
  carouselPreviousVerticalClassName,
  carouselViewportClassName,
  carouselTabListClassName,
  carouselTabClassName,
} from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'
import { Button, buttonVariants } from '../button/button.ts'

// The item is hamur's headless Carousel under shadcn's names (carousel decision 15). The
// directive takes the Root's inputs (`loop`, `align`, `defaultValue`, `slidesPerMove`, `snapType`,
// `autoplay`, …) in place of shadcn's `opts`, which a host directive cannot map; `plugins` is gone
// (autoplay is the Root's `autoplay` input); `(setApi)` emits a handle with read access to the
// current slide and the page count and a change subscription, and with the Root's actions once
// `[actionsRef]` is bound (the Root fills its `current`).

type ClassValue = Parameters<typeof cn>[number]
type ButtonVariants = NonNullable<Parameters<typeof buttonVariants>[0]>

type CarouselEvent = 'select' | 'settle'

type CarouselApi = {
  /** Selects the slide and scrolls to it. */
  scrollTo: (index: number) => void
  /** Goes to the next page, as `CarouselNext`. */
  next: () => void
  /** Goes to the previous page, as `CarouselPrevious`. */
  previous: () => void
  /** Starts the rotation. */
  play: () => void
  /** Stops the rotation. */
  stop: () => void
  /** The index of the current slide, 0-based. */
  readonly value: number
  /** The number of pages; 0 until the slides are registered. */
  readonly pageCount: number
  on: (event: CarouselEvent, listener: (api: CarouselApi) => void) => CarouselApi
  off: (event: CarouselEvent, listener: (api: CarouselApi) => void) => CarouselApi
}

/**
 * `<div uiCarousel aria-label="Photos" [loop]="true">`: the carousel's region (the headless
 * Root, with `mouseDrag` on). `(setApi)` emits the API once the carousel is rendered.
 */
@Component({
  selector: '[uiCarousel]',
  imports: [CarouselValuePrimitive],
  template: `<ng-content /><span hamurCarouselValue hidden></span>`,
  hostDirectives: [
    {
      directive: CarouselRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'orientation',
        'align',
        'slidesPerMove',
        'snapType',
        'loop',
        'autoplay',
        'autoplayInterval',
        'playing',
        'defaultPlaying',
        'mouseDrag',
        'offscreenSlides',
        'scrollBehavior',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueChangeComplete', 'playingChange'],
    },
  ],
  providers: [provideDefaultInputs(CarouselRootPrimitive, { mouseDrag: true })],
  host: { 'data-slot': 'carousel', '[class]': 'computedClass()' },
})
class Carousel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly setApi = output<CarouselApi>()

  private readonly root = inject(CarouselRootPrimitive)
  readonly orientation = this.root.orientation
  readonly api: CarouselApi
  private readonly value = viewChild.required(CarouselValuePrimitive)

  protected readonly computedClass = computed(() => cn(carouselClassName, this.userClass()))

  // The item holds no state or effect (markup only): the API reads the Root's model, `select` is
  // the Root's `valueChange`, and `(setApi)` is emitted in a microtask, once the carousel's
  // template is created.
  constructor() {
    const root = this.root
    const actions = {
      get current() {
        return root.actionsRef()?.current
      },
    }
    const values = () => this.value().values()
    const listeners: Record<CarouselEvent, Set<(api: CarouselApi) => void>> = {
      select: new Set(),
      settle: new Set(),
    }
    const api: CarouselApi = {
      scrollTo: (index) => actions.current?.scrollTo(index),
      next: () => actions.current?.next(),
      previous: () => actions.current?.previous(),
      play: () => actions.current?.play(),
      stop: () => actions.current?.stop(),
      get value() {
        return values().value
      },
      get pageCount() {
        return values().pageCount
      },
      on(event, listener) {
        listeners[event].add(listener)
        return api
      },
      off(event, listener) {
        listeners[event].delete(listener)
        return api
      },
    }
    this.api = api

    root.valueChange.subscribe(({ details }) => {
      if (!details.isCanceled) {
        for (const listener of listeners.select) listener(api)
      }
    })
    root.valueChangeComplete.subscribe(() => {
      for (const listener of listeners.settle) listener(api)
    })
    queueMicrotask(() => this.setApi.emit(api))
  }

  scrollPrev() {
    this.api.previous()
  }

  scrollNext() {
    this.api.next()
  }
}

/**
 * The carousel the part is in: its `api`, `orientation`, `scrollPrev` and `scrollNext`. Call it in
 * an injection context below a `uiCarousel` element.
 */
function useCarousel(): Carousel {
  const context = inject(Carousel, { optional: true })
  if (!context) {
    throw new Error(
      'Base UI: useCarousel must be used within a Carousel. ' +
        'The carousel parts read its API and orientation from it. ' +
        'Render CarouselContent, CarouselItem, CarouselPrevious and CarouselNext inside an ' +
        'element with uiCarousel.',
    )
  }
  return context
}

/**
 * `<div uiCarouselContent>`: the headless Viewport, the scroller that holds the slides, with
 * shadcn's slide container classes and `class` on it.
 */
@Directive({
  selector: '[uiCarouselContent]',
  hostDirectives: [
    {
      directive: CarouselViewportPrimitive,
      inputs: ['renderBeforeHydration', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'carousel-content', '[class]': 'computedClass()' },
})
class CarouselContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly carousel = useCarousel()
  protected readonly computedClass = computed(() =>
    cn(
      carouselViewportClassName,
      this.carousel.orientation() === 'horizontal'
        ? carouselContentHorizontalClassName
        : carouselContentVerticalClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCarouselItem]',
  hostDirectives: [{ directive: CarouselSlidePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'carousel-item', '[class]': 'computedClass()' },
})
class CarouselItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly carousel = useCarousel()
  protected readonly computedClass = computed(() =>
    cn(
      carouselItemClassName,
      this.carousel.orientation() === 'horizontal'
        ? carouselItemHorizontalClassName
        : carouselItemVerticalClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiCarouselPrevious>`: the headless Previous on the Button item, `outline` `icon-sm` by
 * default, with lucide's chevron and a visually hidden label. It keeps focus at the first slide
 * (`aria-disabled`).
 */
@Component({
  selector: '[uiCarouselPrevious]',
  hostDirectives: [CarouselPreviousPrimitive],
  template: `<svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [class]="iconClassName"
    >
      <path d="m15 18-6-6 6-6" /></svg
    ><span [class]="labelClassName">Previous slide</span>`,
})
class CarouselPrevious extends Button {
  override readonly variant = input<ButtonVariants['variant']>('outline')
  override readonly size = input<ButtonVariants['size']>('icon-sm')

  protected override readonly slot = 'carousel-previous'
  protected readonly carousel = useCarousel()
  protected readonly iconClassName = carouselButtonIconClassName
  protected readonly labelClassName = carouselButtonLabelClassName
  protected override readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      carouselButtonClassName,
      this.carousel.orientation() === 'horizontal'
        ? carouselPreviousHorizontalClassName
        : carouselPreviousVerticalClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiCarouselNext>`: as `CarouselPrevious`, for the next slide.
 */
@Component({
  selector: '[uiCarouselNext]',
  hostDirectives: [CarouselNextPrimitive],
  template: `<svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [class]="iconClassName"
    >
      <path d="m9 18 6-6-6-6" /></svg
    ><span [class]="labelClassName">Next slide</span>`,
})
class CarouselNext extends Button {
  override readonly variant = input<ButtonVariants['variant']>('outline')
  override readonly size = input<ButtonVariants['size']>('icon-sm')

  protected override readonly slot = 'carousel-next'
  protected readonly carousel = useCarousel()
  protected readonly iconClassName = carouselButtonIconClassName
  protected readonly labelClassName = carouselButtonLabelClassName
  protected override readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      carouselButtonClassName,
      this.carousel.orientation() === 'horizontal'
        ? carouselNextHorizontalClassName
        : carouselNextVerticalClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiCarouselAutoplayControl>`: starts and stops the rotation of a carousel with
 * `autoplay`, a play or pause icon and a visually hidden label of what pressing it does. shadcn
 * has no counterpart.
 */
@Component({
  selector: '[uiCarouselAutoplayControl]',
  hostDirectives: [CarouselAutoplayControlPrimitive],
  template: `@if (playing()) {
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="14" y="3" width="5" height="18" rx="1" />
        <rect x="5" y="3" width="5" height="18" rx="1" />
      </svg>
    } @else {
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path
          d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
        />
      </svg>
    }
    <span [class]="labelClassName">{{ label() }}</span>`,
})
class CarouselAutoplayControl extends Button {
  override readonly variant = input<ButtonVariants['variant']>('outline')
  override readonly size = input<ButtonVariants['size']>('icon-sm')

  protected override readonly slot = 'carousel-autoplay-control'
  private readonly root = inject(CarouselRootPrimitive)
  protected readonly labelClassName = carouselButtonLabelClassName
  private readonly control = inject(CarouselAutoplayControlPrimitive)
  protected readonly playing = computed(() => this.control.state().playing)
  protected readonly label = computed(() => {
    const labels = this.root.labels()
    return this.playing()
      ? (labels?.autoplayStop ?? 'Stop automatic slide show')
      : (labels?.autoplayStart ?? 'Start automatic slide show')
  })
  protected override readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      carouselAutoplayControlClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCarouselTabList]',
  hostDirectives: [
    {
      directive: CarouselTabListPrimitive,
      inputs: ['activateOnFocus', 'loopFocus', 'children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'carousel-tab-list', '[class]': 'computedClass()' },
})
class CarouselTabList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(carouselTabListClassName, this.userClass()))
}

@Directive({
  selector: '[uiCarouselTab]',
  hostDirectives: [
    {
      directive: CarouselTabPrimitive,
      inputs: ['page', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'carousel-tab', '[class]': 'computedClass()' },
})
class CarouselTab {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(carouselTabClassName, this.userClass()))
}

export {
  CarouselTab,
  CarouselTabList,
  type CarouselApi,
  Carousel,
  CarouselAutoplayControl,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  useCarousel,
}
