<script lang="ts">
  import { Card, CardContent } from '#lib/components/ui/card/index.js'
  import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
  } from '#lib/components/ui/carousel/index.js'
</script>

<Carousel aria-label="Numbers" class="mx-12 w-full max-w-48 sm:max-w-xs">
  <CarouselContent>
    {#each Array.from({ length: 5 }, (_, index) => index) as index (index)}
      <CarouselItem>
        <Card>
          <CardContent class="flex aspect-square items-center justify-center">
            <span class="text-4xl font-semibold">{index + 1}</span>
          </CardContent>
        </Card>
      </CarouselItem>
    {/each}
  </CarouselContent>
  <CarouselPrevious />
  <CarouselNext />
</Carousel>
