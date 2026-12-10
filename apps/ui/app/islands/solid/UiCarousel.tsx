import { For } from 'solid-js'
import { Card, CardContent } from '@hamur/ui/solid/card'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@hamur/ui/solid/carousel'

export default function CarouselDemo() {
  return (
    <Carousel aria-label="Numbers" class="mx-12 w-full max-w-48 sm:max-w-xs">
      <CarouselContent>
        <For each={[1, 2, 3, 4, 5]}>
          {(index) => (
            <CarouselItem>
              <Card>
                <CardContent class="flex aspect-square items-center justify-center">
                  <span class="text-4xl font-semibold">{index}</span>
                </CardContent>
              </Card>
            </CarouselItem>
          )}
        </For>
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  )
}
