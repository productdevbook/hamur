<script lang="ts">
  import {
    Carousel,
    CarouselContent,
    CarouselItem,
    type CarouselApi,
    type useCarousel,
  } from '../../../svelte/carousel'
  import CarouselProbe from './CarouselProbe.svelte'

  let {
    setApi,
    onContext,
  }: {
    setApi: (api: CarouselApi) => void
    onContext: (context: ReturnType<typeof useCarousel>) => void
  } = $props()
</script>

<Carousel {setApi} aria-label="Probe">
  <CarouselContent>
    <CarouselItem>1</CarouselItem>
    <CarouselItem>2</CarouselItem>
  </CarouselContent>
  <CarouselProbe {onContext} />
</Carousel>
