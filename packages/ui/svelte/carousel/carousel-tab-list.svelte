<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import { carouselTabListClassName } from '../../styles/carousel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof CarouselPrimitive.TabList> = $props()
</script>

<CarouselPrimitive.TabList
  bind:ref
  data-slot="carousel-tab-list"
  class={cn(carouselTabListClassName, className)}
  {...restProps}
/>
