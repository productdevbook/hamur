'use client'

import * as React from 'react'
import { Carousel as CarouselPrimitive } from '@hamur/ui-react/carousel'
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

// The item is hamur's headless Carousel under shadcn's names (10 · As built, carousel
// decision 15). `opts` keeps the Embla options that map onto it; `plugins` is gone (autoplay is the
// Root's `autoplay` prop); `setApi` receives a handle of the Root's actions with read access to the
// current slide and the page count, and a change subscription.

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
  api: CarouselApi
  orientation: 'horizontal' | 'vertical'
  scrollPrev: () => void
  scrollNext: () => void
}

const CarouselContext = React.createContext<CarouselContextProps | null>(null)

function useCarousel() {
  const context = React.useContext(CarouselContext)
  if (!context) {
    throw new Error(
      'Base UI: useCarousel must be used within a Carousel. ' +
        'The carousel parts read its API and orientation from it. ' +
        'Render CarouselContent, CarouselItem, CarouselPrevious and CarouselNext inside <Carousel>.',
    )
  }

  return context
}

type CarouselStore = {
  value: number
  pageCount: number
  actions: CarouselPrimitive.Root.Actions | null
  setApi: ((api: CarouselApi) => void) | undefined
  listeners: Record<CarouselEvent, Set<(api: CarouselApi) => void>>
  api: CarouselApi
  actionsRef: { current: CarouselPrimitive.Root.Actions | null }
}

// The item holds no state or effect (markup only): the API reads a plain record that the Root's
// `onValueChange` and a hidden Value write, and `setApi` is called when the Root assigns its
// actions to `actionsRef`.
function createStore(startIndex: number): CarouselStore {
  const store: CarouselStore = {
    value: startIndex,
    pageCount: 0,
    actions: null,
    setApi: undefined,
    listeners: { select: new Set(), settle: new Set() },
    api: {
      scrollTo: (index) => store.actions?.scrollTo(index),
      next: () => store.actions?.next(),
      previous: () => store.actions?.previous(),
      play: () => store.actions?.play(),
      stop: () => store.actions?.stop(),
      get value() {
        return store.value
      },
      get pageCount() {
        return store.pageCount
      },
      on(event, listener) {
        store.listeners[event].add(listener)
        return store.api
      },
      off(event, listener) {
        store.listeners[event].delete(listener)
        return store.api
      },
    },
    actionsRef: {
      get current() {
        return store.actions
      },
      set current(actions) {
        store.actions = actions
        if (actions) {
          store.setApi?.(store.api)
        }
      },
    },
  }
  return store
}

function Carousel({
  orientation: orientationProp,
  opts,
  setApi,
  onValueChange,
  onValueChangeComplete,
  className,
  children,
  ...props
}: Omit<CarouselPrimitive.Root.Props, 'actionsRef' | 'orientation' | 'className'> &
  CarouselProps & { className?: string }) {
  const orientation = orientationProp ?? (opts?.axis === 'y' ? 'vertical' : 'horizontal')

  const storeRef = React.useRef<CarouselStore>(null)
  storeRef.current ??= createStore(opts?.startIndex ?? 0)
  const store = storeRef.current
  store.setApi = setApi

  const context = React.useMemo(
    () => ({
      api: store.api,
      orientation,
      scrollPrev: () => store.api.previous(),
      scrollNext: () => store.api.next(),
    }),
    [store, orientation],
  )

  return (
    <CarouselContext.Provider value={context}>
      <CarouselPrimitive.Root
        actionsRef={store.actionsRef}
        orientation={orientation}
        align={opts?.align}
        loop={opts?.loop}
        defaultValue={opts?.startIndex}
        slidesPerMove={opts?.slidesToScroll}
        snapType={opts?.dragFree ? 'proximity' : undefined}
        mouseDrag={opts?.watchDrag ?? true}
        data-slot="carousel"
        className={cn(carouselClassName, className)}
        {...props}
        onValueChange={(value, details) => {
          onValueChange?.(value, details)
          if (!details.isCanceled) {
            store.value = value
            store.pageCount = details.pageCount
            for (const listener of store.listeners.select) listener(store.api)
          }
        }}
        onValueChangeComplete={(value) => {
          onValueChangeComplete?.(value)
          for (const listener of store.listeners.settle) listener(store.api)
        }}
      >
        {children}
        <CarouselPrimitive.Value hidden>
          {(current) => {
            store.value = current.value
            store.pageCount = current.pageCount
            return null
          }}
        </CarouselPrimitive.Value>
      </CarouselPrimitive.Root>
    </CarouselContext.Provider>
  )
}

function CarouselContent({
  className,
  ...props
}: Omit<CarouselPrimitive.Viewport.Props, 'className'> & { className?: string }) {
  const { orientation } = useCarousel()

  return (
    <CarouselPrimitive.Viewport
      data-slot="carousel-content"
      className={cn(
        carouselViewportClassName,
        orientation === 'horizontal'
          ? carouselContentHorizontalClassName
          : carouselContentVerticalClassName,
        className,
      )}
      {...props}
    />
  )
}

function CarouselItem({
  className,
  ...props
}: Omit<CarouselPrimitive.Slide.Props, 'className'> & { className?: string }) {
  const { orientation } = useCarousel()

  return (
    <CarouselPrimitive.Slide
      data-slot="carousel-item"
      className={cn(
        carouselItemClassName,
        orientation === 'horizontal'
          ? carouselItemHorizontalClassName
          : carouselItemVerticalClassName,
        className,
      )}
      {...props}
    />
  )
}

// shadcn's `IconPlaceholder`s (lucide `ChevronLeftIcon`, `ChevronRightIcon`) as inline SVGs, so the
// item needs no icon library.
function Icon({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  )
}

function CarouselPrevious({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: Omit<CarouselPrimitive.Previous.Props, 'render' | 'className'> & { className?: string } & Pick<
    React.ComponentProps<typeof Button>,
    'variant' | 'size'
  >) {
  const { orientation } = useCarousel()

  return (
    <CarouselPrimitive.Previous
      data-slot="carousel-previous"
      render={<Button variant={variant} size={size} />}
      className={cn(
        carouselButtonClassName,
        orientation === 'horizontal'
          ? carouselPreviousHorizontalClassName
          : carouselPreviousVerticalClassName,
        className,
      )}
      {...props}
    >
      <Icon className={carouselButtonIconClassName}>
        <path d="m15 18-6-6 6-6" />
      </Icon>
      <span className={carouselButtonLabelClassName}>Previous slide</span>
    </CarouselPrimitive.Previous>
  )
}

function CarouselNext({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: Omit<CarouselPrimitive.Next.Props, 'render' | 'className'> & { className?: string } & Pick<
    React.ComponentProps<typeof Button>,
    'variant' | 'size'
  >) {
  const { orientation } = useCarousel()

  return (
    <CarouselPrimitive.Next
      data-slot="carousel-next"
      render={<Button variant={variant} size={size} />}
      className={cn(
        carouselButtonClassName,
        orientation === 'horizontal'
          ? carouselNextHorizontalClassName
          : carouselNextVerticalClassName,
        className,
      )}
      {...props}
    >
      <Icon className={carouselButtonIconClassName}>
        <path d="m9 18 6-6-6-6" />
      </Icon>
      <span className={carouselButtonLabelClassName}>Next slide</span>
    </CarouselPrimitive.Next>
  )
}

/** Starts and stops the rotation of a Carousel with `autoplay`; shadcn has no counterpart. */
function CarouselAutoplayControl({
  className,
  variant = 'outline',
  size = 'icon-sm',
  ...props
}: Omit<CarouselPrimitive.AutoplayControl.Props, 'render' | 'className'> & {
  className?: string
} & Pick<React.ComponentProps<typeof Button>, 'variant' | 'size'>) {
  return (
    <CarouselPrimitive.AutoplayControl
      data-slot="carousel-autoplay-control"
      render={(renderProps, state) => (
        <Button variant={variant} size={size} {...renderProps}>
          {renderProps.children ??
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
      className={cn(carouselAutoplayControlClassName, className)}
      {...props}
    />
  )
}

function CarouselTabList({
  className,
  ...props
}: React.ComponentProps<typeof CarouselPrimitive.TabList>) {
  return (
    <CarouselPrimitive.TabList
      data-slot="carousel-tab-list"
      className={cn(carouselTabListClassName, className)}
      {...props}
    />
  )
}

function CarouselTab({ className, ...props }: React.ComponentProps<typeof CarouselPrimitive.Tab>) {
  return (
    <CarouselPrimitive.Tab
      data-slot="carousel-tab"
      className={cn(carouselTabClassName, className)}
      {...props}
    />
  )
}

export {
  CarouselTab,
  CarouselTabList,
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselAutoplayControl,
  useCarousel,
}
