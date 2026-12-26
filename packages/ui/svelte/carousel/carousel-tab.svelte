<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import { Carousel as CarouselPrimitive } from '@hamur/ui-svelte/carousel'
  import { carouselTabClassName } from '../../styles/carousel.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ComponentProps<typeof CarouselPrimitive.Tab> = $props()
</script>

<CarouselPrimitive.Tab
  bind:ref
  data-slot="carousel-tab"
  class={cn(carouselTabClassName, className)}
  {...restProps}
/>
