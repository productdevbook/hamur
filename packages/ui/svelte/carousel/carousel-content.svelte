<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import type { CarouselViewportProps } from '@hamur/ui-svelte/carousel'
  import {
    carouselContentHorizontalClassName,
    carouselContentVerticalClassName,
    carouselViewportClassName,
  } from '../../styles/carousel.ts'
  import { cn } from '../../styles/utils.ts'
  import { useCarousel } from './carousel.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: CarouselViewportProps & { class?: ClassValue; ref?: HTMLDivElement | null } = $props()

  const carousel = useCarousel()
</script>

<CarouselPrimitive.Viewport
  bind:ref
  data-slot="carousel-content"
  class={cn(
    carouselViewportClassName,
    carousel.orientation === 'horizontal'
      ? carouselContentHorizontalClassName
      : carouselContentVerticalClassName,
    className,
  )}
  {...restProps}
>
  {@render children?.()}
</CarouselPrimitive.Viewport>
