<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import {
    Carousel,
    CarouselAutoplayControl,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
    type CarouselApi,
  } from '../../../svelte/carousel'

  let {
    count = 3,
    orientation,
    opts,
    autoplay = false,
    setApi,
  }: {
    count?: number
    orientation?: 'horizontal' | 'vertical'
    opts?: ComponentProps<typeof Carousel>['opts']
    autoplay?: boolean
    setApi?: (api: CarouselApi) => void
  } = $props()
</script>

<Carousel {orientation} {opts} {autoplay} {setApi} aria-label="Slides" class="mt-7">
  <CarouselContent class="mt-6">
    {#each Array.from({ length: count }, (_, index) => index) as index (index)}
      <CarouselItem class="mt-5">Slide {index + 1}</CarouselItem>
    {/each}
  </CarouselContent>
  <CarouselPrevious />
  <CarouselNext />
  <CarouselAutoplayControl />
</Carousel>
