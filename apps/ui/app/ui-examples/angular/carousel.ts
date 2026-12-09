import { Component } from '@angular/core'
import { Card, CardContent } from '@/components/ui/card/card'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel/carousel'

@Component({
  selector: 'ui-carousel-demo',
  imports: [
    Card,
    CardContent,
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
  ],
  template: `
    <div uiCarousel aria-label="Numbers" class="mx-12 w-full max-w-48 sm:max-w-xs">
      <div uiCarouselContent>
        @for (slide of slides; track slide) {
          <div uiCarouselItem>
            <div uiCard>
              <div uiCardContent class="flex aspect-square items-center justify-center">
                <span class="text-4xl font-semibold">{{ slide }}</span>
              </div>
            </div>
          </div>
        }
      </div>
      <button uiCarouselPrevious></button>
      <button uiCarouselNext></button>
    </div>
  `,
})
export class Example {
  readonly slides = [1, 2, 3, 4, 5]
}
