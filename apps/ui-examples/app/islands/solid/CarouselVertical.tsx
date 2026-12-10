import { For } from 'solid-js'
import { Carousel } from '@hamur/ui-solid/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
]

export default function CarouselVerticalExample() {
  return (
    <Carousel.Root class="carousel carousel-vertical" aria-label="Places" orientation="vertical">
      <div class="carousel-side">
        <Carousel.Previous class="button button-square carousel-arrow carousel-prev" />
        <Carousel.TabList class="carousel-tabs">
          {(page: Carousel.TabList.Page) => <Carousel.Tab page={page.index} class="carousel-tab" />}
        </Carousel.TabList>
        <Carousel.Next class="button button-square carousel-arrow carousel-next" />
      </div>
      <Carousel.Viewport class="carousel-viewport" tabindex="0">
        <For each={slides}>
          {(slide) => (
            <Carousel.Slide class="carousel-slide">
              <p class="carousel-slide-title">{slide.title}</p>
              <p class="muted">{slide.text}</p>
            </Carousel.Slide>
          )}
        </For>
      </Carousel.Viewport>
    </Carousel.Root>
  )
}
