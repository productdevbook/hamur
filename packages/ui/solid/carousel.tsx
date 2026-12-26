import { createContext, omit, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ComponentProps } from '@solidjs/web'
import { Carousel as CarouselPrimitive } from '@hamur/ui-solid/carousel'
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
} from '../styles/carousel.ts'
import { cn } from '../styles/utils.ts'
import { Button } from './button.tsx'

// The item is hamur's headless Carousel under shadcn's names (carousel decision 15). `opts`
// keeps the Embla options that map onto it; `plugins` is gone (autoplay is the Root's `autoplay`
// prop); `setApi` receives a handle of the Root's actions with read access to the current slide and
// the page count, and a change subscription.

type CarouselEvent = 'select' | 'settle'

type CarouselApi = CarouselPrimitive.Root.Actions & {
  /** The index of the current slide, 0-based. */
  readonly value: number
  /** The number of pages; 0 until the slides are registered. */
  readonly pageCount: number
  on: (event: CarouselEvent, listener: (api: CarouselApi) => void) => CarouselApi
  off: (event: CarouselEvent, listener: (api: CarouselApi) => void) => CarouselApi
}

type CarouselOptions = {
  align?: 'start' | 'center' | 'end'
  axis?: 'x' | 'y'
  loop?: boolean
  startIndex?: number
  slidesToScroll?: 'auto' | number
  dragFree?: boolean
  watchDrag?: boolean
}

type CarouselProps = {
  opts?: CarouselOptions
  orientation?: 'horizontal' | 'vertical'
  setApi?: (api: CarouselApi) => void
}

type CarouselContextProps = {
  readonly api: CarouselApi
  readonly orientation: 'horizontal' | 'vertical'
  scrollPrev: () => void
  scrollNext: () => void
}

const CarouselContext = createContext<CarouselContextProps | null>(null)

function useCarousel() {
  const context = useContext(CarouselContext)
  if (!context) {
    throw new Error(
      'Base UI: useCarousel must be used within a Carousel. ' +
        'The carousel parts read its API and orientation from it. ' +
        'Render CarouselContent, CarouselItem, CarouselPrevious and CarouselNext inside <Carousel>.',
    )
  }

  return context
}

function Carousel(
  props: Omit<CarouselPrimitive.Root.Props, 'actionsRef' | 'orientation'> & CarouselProps,
) {
  const rest = omit(
    props,
    'class',
    'children',
    'orientation',
    'opts',
    'setApi',
    'onValueChange',
    'onValueChangeComplete',
  )
  const orientation = () =>
    props.orientation ?? (props.opts?.axis === 'y' ? 'vertical' : 'horizontal')

  // The item holds no state or effect (markup only): the API reads a plain record that the Root's
  // `onValueChange` and a hidden Value write, and `setApi` is called when the Root assigns its
  // actions to `actionsRef`.
  const state = { value: untrack(() => props.opts?.startIndex ?? 0), pageCount: 0 }
  let actions: CarouselPrimitive.Root.Actions | null = null
  const listeners: Record<CarouselEvent, Set<(api: CarouselApi) => void>> = {
    select: new Set(),
    settle: new Set(),
  }
  const api: CarouselApi = {
    scrollTo: (index) => actions?.scrollTo(index),
    next: () => actions?.next(),
    previous: () => actions?.previous(),
    play: () => actions?.play(),
    stop: () => actions?.stop(),
    get value() {
      return state.value
    },
    get pageCount() {
      return state.pageCount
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
  const actionsRef = {
    get current() {
      return actions
    },
    set current(value: CarouselPrimitive.Root.Actions | null) {
      actions = value
      if (value) {
        props.setApi?.(api)
      }
    },
  }

  const context: CarouselContextProps = {
    api,
    get orientation() {
      return orientation()
    },
    scrollPrev: () => api.previous(),
    scrollNext: () => api.next(),
  }

  return (
    <CarouselContext value={context}>
      <CarouselPrimitive.Root
        actionsRef={actionsRef}
        orientation={orientation()}
        align={props.opts?.align}
        loop={props.opts?.loop}
        defaultValue={props.opts?.startIndex}
        slidesPerMove={props.opts?.slidesToScroll}
        snapType={props.opts?.dragFree ? 'proximity' : undefined}
        mouseDrag={props.opts?.watchDrag ?? true}
        data-slot="carousel"
        class={cn(carouselClassName, props.class)}
        onValueChange={(value, details) => {
          props.onValueChange?.(value, details)
          if (!details.isCanceled) {
            state.value = value
            state.pageCount = details.pageCount
            for (const listener of listeners.select) listener(api)
          }
        }}
        onValueChangeComplete={(value) => {
          props.onValueChangeComplete?.(value)
          for (const listener of listeners.settle) listener(api)
        }}
        {...rest}
      >
        {props.children}
        <CarouselPrimitive.Value hidden>
          {(current) => {
            state.value = current.value
            state.pageCount = current.pageCount
            return ''
          }}
        </CarouselPrimitive.Value>
      </CarouselPrimitive.Root>
    </CarouselContext>
  )
}

function CarouselContent(props: CarouselPrimitive.Viewport.Props) {
  const carousel = useCarousel()
  const rest = omit(props, 'class')

  return (
    <CarouselPrimitive.Viewport
      data-slot="carousel-content"
      class={cn(
        carouselViewportClassName,
        carousel.orientation === 'horizontal'
          ? carouselContentHorizontalClassName
          : carouselContentVerticalClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CarouselItem(props: CarouselPrimitive.Slide.Props) {
  const carousel = useCarousel()
  const rest = omit(props, 'class')

  return (
    <CarouselPrimitive.Slide
      data-slot="carousel-item"
      class={cn(
        carouselItemClassName,
        carousel.orientation === 'horizontal'
          ? carouselItemHorizontalClassName
          : carouselItemVerticalClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

// shadcn's `IconPlaceholder`s (lucide `ChevronLeftIcon`, `ChevronRightIcon`) as inline SVGs, so the
// item needs no icon library.
function Icon(props: { class?: string; children: JSX.Element }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={props.class}
    >
      {props.children}
    </svg>
  )
}

type ButtonStyleProps = Pick<ComponentProps<typeof Button>, 'variant' | 'size'>

function CarouselPrevious(
  props: Omit<CarouselPrimitive.Previous.Props, 'render'> & ButtonStyleProps,
) {
  const carousel = useCarousel()
  const rest = omit(props, 'class', 'variant', 'size')

  return (
    <CarouselPrimitive.Previous
      data-slot="carousel-previous"
      render={(buttonProps) => (
        <Button
          variant={props.variant ?? 'outline'}
          size={props.size ?? 'icon-sm'}
          {...buttonProps}
        />
      )}
      class={cn(
        carouselButtonClassName,
        carousel.orientation === 'horizontal'
          ? carouselPreviousHorizontalClassName
          : carouselPreviousVerticalClassName,
        props.class,
      )}
      {...rest}
    >
      <Icon class={carouselButtonIconClassName}>
        <path d="m15 18-6-6 6-6" />
      </Icon>
      <span class={carouselButtonLabelClassName}>Previous slide</span>
    </CarouselPrimitive.Previous>
  )
}

function CarouselNext(props: Omit<CarouselPrimitive.Next.Props, 'render'> & ButtonStyleProps) {
  const carousel = useCarousel()
  const rest = omit(props, 'class', 'variant', 'size')

  return (
    <CarouselPrimitive.Next
      data-slot="carousel-next"
      render={(buttonProps) => (
        <Button
          variant={props.variant ?? 'outline'}
          size={props.size ?? 'icon-sm'}
          {...buttonProps}
        />
      )}
      class={cn(
        carouselButtonClassName,
        carousel.orientation === 'horizontal'
          ? carouselNextHorizontalClassName
          : carouselNextVerticalClassName,
        props.class,
      )}
      {...rest}
    >
      <Icon class={carouselButtonIconClassName}>
        <path d="m9 18 6-6-6-6" />
      </Icon>
      <span class={carouselButtonLabelClassName}>Next slide</span>
    </CarouselPrimitive.Next>
  )
}

/** Starts and stops the rotation of a Carousel with `autoplay`; shadcn has no counterpart. */
function CarouselAutoplayControl(
  props: Omit<CarouselPrimitive.AutoplayControl.Props, 'render'> & ButtonStyleProps,
) {
  const rest = omit(props, 'class', 'variant', 'size')

  return (
    <CarouselPrimitive.AutoplayControl
      data-slot="carousel-autoplay-control"
      render={(buttonProps, state) => (
        <Button
          variant={props.variant ?? 'outline'}
          size={props.size ?? 'icon-sm'}
          {...buttonProps}
        >
          {buttonProps.children ??
            (state.playing ? (
              <Icon>
                <rect x="14" y="3" width="5" height="18" rx="1" />
                <rect x="5" y="3" width="5" height="18" rx="1" />
              </Icon>
            ) : (
              <Icon>
                <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
              </Icon>
            ))}
        </Button>
      )}
      class={cn(carouselAutoplayControlClassName, props.class)}
      {...rest}
    />
  )
}

function CarouselTabList(props: ComponentProps<typeof CarouselPrimitive.TabList>) {
  const rest = omit(props, 'class')
  return (
    <CarouselPrimitive.TabList
      data-slot="carousel-tab-list"
      class={cn(carouselTabListClassName, props.class)}
      {...rest}
    />
  )
}

function CarouselTab(props: ComponentProps<typeof CarouselPrimitive.Tab>) {
  const rest = omit(props, 'class')
  return (
    <CarouselPrimitive.Tab
      data-slot="carousel-tab"
      class={cn(carouselTabClassName, props.class)}
      {...rest}
    />
  )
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
