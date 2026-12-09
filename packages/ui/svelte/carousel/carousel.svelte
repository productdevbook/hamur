<script lang="ts" module>
  import { getContext } from 'svelte'
  import type { ClassValue } from 'svelte/elements'
  import type { CarouselRootActions, CarouselRootProps } from '@hamur/ui-svelte/carousel'

  // The item is hamur's headless Carousel under shadcn's names (carousel decision 15).
  // `opts` keeps the Embla options that map onto it; `plugins` is gone (autoplay is the Root's
  // `autoplay` prop); `setApi` receives a handle of the Root's actions with read access to the
  // current slide and the page count, and a change subscription.

  type CarouselEvent = 'select' | 'settle'

  export type CarouselApi = CarouselRootActions & {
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

  const CAROUSEL = Symbol('carousel')

  export function useCarousel(): CarouselContextProps {
    const context = getContext<CarouselContextProps | undefined>(CAROUSEL)
    if (!context) {
      throw new Error(
        'Base UI: useCarousel must be used within a Carousel. ' +
          'The carousel parts read its API and orientation from it. ' +
          'Render CarouselContent, CarouselItem, CarouselPrevious and CarouselNext inside <Carousel>.',
      )
    }
    return context
  }
</script>

<script lang="ts">
  import { setContext, untrack } from 'svelte'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import type { CarouselRootChangeEventDetails } from '@hamur/ui-svelte/carousel'
  import { carouselClassName } from '../../styles/carousel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    orientation: orientationProp,
    opts,
    setApi,
    class: className,
    onValueChange,
    onValueChangeComplete,
    children,
    ...restProps
  }: CarouselRootProps & CarouselProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()

  const orientation = $derived(orientationProp ?? (opts?.axis === 'y' ? 'vertical' : 'horizontal'))

  // The item holds no state or effect (markup only): the API reads a plain record that the Root's
  // `onValueChange` and a hidden Value write, and `setApi` is called when the Root assigns its
  // actions to `actionsRef`.
  const state = { value: untrack(() => opts?.startIndex ?? 0), pageCount: 0 }
  let actions: CarouselRootActions | null = null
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
    set current(value: CarouselRootActions | null) {
      actions = value
      if (value) {
        setApi?.(api)
      }
    },
  }

  function select(value: number, details: CarouselRootChangeEventDetails) {
    onValueChange?.(value, details)
    if (!details.isCanceled) {
      state.value = value
      state.pageCount = details.pageCount
      for (const listener of listeners.select) listener(api)
    }
  }

  function settle(value: number) {
    onValueChangeComplete?.(value)
    for (const listener of listeners.settle) listener(api)
  }

  // A hidden Value's snippet hands the Root's model to the API while it renders, and shows no text.
  function track(value: number, pageCount: number) {
    state.value = value
    state.pageCount = pageCount
    return ''
  }

  setContext<CarouselContextProps>(CAROUSEL, {
    api,
    get orientation() {
      return orientation
    },
    scrollPrev: () => api.previous(),
    scrollNext: () => api.next(),
  })
</script>

<CarouselPrimitive.Root
  bind:ref
  {actionsRef}
  {orientation}
  align={opts?.align}
  loop={opts?.loop}
  defaultValue={opts?.startIndex}
  slidesPerMove={opts?.slidesToScroll}
  snapType={opts?.dragFree ? 'proximity' : undefined}
  mouseDrag={opts?.watchDrag ?? true}
  data-slot="carousel"
  class={cn(carouselClassName, className)}
  onValueChange={select}
  onValueChangeComplete={settle}
  {...restProps}
>
  {@render children?.()}
  <CarouselPrimitive.Value hidden>
    {#snippet children(current)}{track(current.value, current.pageCount)}{/snippet}
  </CarouselPrimitive.Value>
</CarouselPrimitive.Root>
