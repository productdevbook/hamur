<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { h, mergeProps } from 'vue'
import { Carousel as CarouselPrimitive } from '@hamur/ui-vue/carousel'
import { carouselAutoplayControlClassName } from '../../styles/carousel.ts'
import { Button, buttonVariants } from '../button'

// Starts and stops the rotation of a Carousel with `autoplay`; shadcn has no counterpart.
const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'outline', size: 'icon-sm' },
)

const slots = defineSlots<{ default?: () => unknown }>()

const icon = (playing: boolean) =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    playing
      ? [
          h('rect', { x: '14', y: '3', width: '5', height: '18', rx: '1' }),
          h('rect', { x: '5', y: '3', width: '5', height: '18', rx: '1' }),
        ]
      : [
          h('path', {
            d: 'M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z',
          }),
        ],
  )

// Without a slot the Button holds the play or pause icon, and the headless part names it.
const button = (buttonProps: Record<string, unknown>, state: { playing: boolean }) =>
  h(
    Button,
    mergeProps(buttonProps, {
      variant: props.variant,
      size: props.size,
      class: carouselAutoplayControlClassName,
    }),
    slots.default ? undefined : () => icon(state.playing),
  )
</script>

<template>
  <CarouselPrimitive.AutoplayControl
    data-slot="carousel-autoplay-control"
    :class="props.class"
    :render="button"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </CarouselPrimitive.AutoplayControl>
</template>
