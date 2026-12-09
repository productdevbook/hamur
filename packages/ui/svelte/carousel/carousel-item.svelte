<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import type { CarouselSlideProps } from '@hamur/ui-svelte/carousel'
  import {
    carouselItemClassName,
    carouselItemHorizontalClassName,
    carouselItemVerticalClassName,
  } from '../../styles/carousel.ts'
  import { cn } from '../../styles/utils.ts'
  import { useCarousel } from './carousel.svelte'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: CarouselSlideProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()

  const carousel = useCarousel()
</script>

<CarouselPrimitive.Slide
  bind:ref
  data-slot="carousel-item"
  class={cn(
    carouselItemClassName,
    carousel.orientation === 'horizontal'
      ? carouselItemHorizontalClassName
      : carouselItemVerticalClassName,
    className,
  )}
  {...restProps}
>
  {@render children?.()}
</CarouselPrimitive.Slide>
