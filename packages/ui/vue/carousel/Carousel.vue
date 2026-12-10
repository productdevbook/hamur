<script lang="ts">
import type { InjectionKey } from 'vue'
import { inject } from 'vue'
import type { CarouselRootActions } from '@hamur/ui-vue/carousel'

// The item is hamur's headless Carousel under shadcn's names (carousel decision 15). `opts`
// keeps the Embla options that map onto it; `plugins` is gone (autoplay is the Root's `autoplay`
// prop); `init-api` receives a handle of the Root's actions with read access to the current slide
// and the page count, and a change subscription.

export type CarouselEvent = 'select' | 'settle'

export type CarouselApi = CarouselRootActions & {
  /** The index of the current slide, 0-based. */
  readonly value: number
  /** The number of pages; 0 until the slides are registered. */
  readonly pageCount: number
  on: (event: CarouselEvent, listener: (api: CarouselApi) => void) => CarouselApi
  off: (event: CarouselEvent, listener: (api: CarouselApi) => void) => CarouselApi
}

export interface CarouselOptions {
  align?: 'start' | 'center' | 'end'
  axis?: 'x' | 'y'
  loop?: boolean
  startIndex?: number
  slidesToScroll?: 'auto' | number
  dragFree?: boolean
  watchDrag?: boolean
}

export interface CarouselProps {
  opts?: CarouselOptions
  orientation?: 'horizontal' | 'vertical'
}

export interface CarouselContextProps {
  readonly api: CarouselApi
  readonly orientation: 'horizontal' | 'vertical'
  scrollPrev: () => void
  scrollNext: () => void
}

export const CarouselKey: InjectionKey<CarouselContextProps> = Symbol('CarouselContext')

export function useCarousel(): CarouselContextProps {
  const context = inject(CarouselKey, null)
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

<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, nextTick, provide } from 'vue'
import { Carousel as CarouselPrimitive } from '@hamur/ui-vue/carousel'
import type { CarouselRootChangeEventDetails } from '@hamur/ui-vue/carousel'
import { carouselClassName } from '../../styles/carousel.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<CarouselProps & { class?: HTMLAttributes['class'] }>()

const emit = defineEmits<{ initApi: [api: CarouselApi] }>()

const orientation = computed(
  () => props.orientation ?? (props.opts?.axis === 'y' ? 'vertical' : 'horizontal'),
)

// The item holds no state or effect (markup only): the API reads a plain record that the Root's
// `value-change` and a hidden Value write, and `init-api` is emitted when the Root assigns its
// actions to `actionsRef`.
const state = { value: props.opts?.startIndex ?? 0, pageCount: 0 }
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
      void nextTick(() => emit('initApi', api))
    }
  },
}

const select = (value: number, details: CarouselRootChangeEventDetails) => {
  if (!details.isCanceled) {
    state.value = value
    state.pageCount = details.pageCount
    for (const listener of listeners.select) listener(api)
  }
}

const settle = () => {
  for (const listener of listeners.settle) listener(api)
}

// A hidden Value's slot hands the Root's model to the API while it renders, and shows no text.
const track = (value: number, pageCount: number) => {
  state.value = value
  state.pageCount = pageCount
  return ''
}

provide(CarouselKey, {
  api,
  get orientation() {
    return orientation.value
  },
  scrollPrev: () => api.previous(),
  scrollNext: () => api.next(),
})
</script>

<template>
  <CarouselPrimitive.Root
    :actions-ref="actionsRef"
    :orientation="orientation"
    :align="opts?.align"
    :loop="opts?.loop"
    :default-value="opts?.startIndex"
    :slides-per-move="opts?.slidesToScroll"
    :snap-type="opts?.dragFree ? 'proximity' : undefined"
    :mouse-drag="opts?.watchDrag ?? true"
    data-slot="carousel"
    :class="cn(carouselClassName, props.class)"
    @value-change="select"
    @value-change-complete="settle"
  >
    <slot />
    <CarouselPrimitive.Value hidden v-slot="{ state }">{{
      track(state.value, state.pageCount)
    }}</CarouselPrimitive.Value>
  </CarouselPrimitive.Root>
</template>
