import { For } from 'solid-js'
import { Carousel } from '@hamur/ui-solid/carousel'

const items = [
  'Linen shirt',
  'Wool scarf',
  'Canvas tote',
  'Leather belt',
  'Cotton socks',
  'Rain jacket',
  'Knit beanie',
  'Denim cap',
]

export default function CarouselMultipleExample() {
  return (
    <Carousel.Root class="carousel carousel-multiple" aria-label="New arrivals">
      <div class="carousel-bar">
        <Carousel.Value class="carousel-value" />
        <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
        <Carousel.Next class="button button-square carousel-arrow carousel-next" />
      </div>
      <Carousel.Viewport class="carousel-viewport" tabindex="0">
        <For each={items}>
          {(item) => (
            <Carousel.Slide class="carousel-slide">
              <p class="carousel-slide-title">{item}</p>
            </Carousel.Slide>
          )}
        </For>
      </Carousel.Viewport>
      <Carousel.TabList class="carousel-tabs">
        {(page: Carousel.TabList.Page) => <Carousel.Tab page={page.index} class="carousel-tab" />}
      </Carousel.TabList>
    </Carousel.Root>
  )
}
