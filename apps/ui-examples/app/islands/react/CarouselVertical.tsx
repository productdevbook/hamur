import { Carousel } from '@hamur/ui-react/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
]

export default function CarouselVerticalExample() {
  return (
    <Carousel.Root
      className="carousel carousel-vertical"
      aria-label="Places"
      orientation="vertical"
    >
      <div className="carousel-side">
        <Carousel.Previous className="button button-square carousel-arrow carousel-prev" />
        <Carousel.TabList className="carousel-tabs">
          {(page) => <Carousel.Tab page={page.index} className="carousel-tab" />}
        </Carousel.TabList>
        <Carousel.Next className="button button-square carousel-arrow carousel-next" />
      </div>
      <Carousel.Viewport className="carousel-viewport" tabIndex={0}>
        {slides.map((slide) => (
          <Carousel.Slide key={slide.title} className="carousel-slide">
            <p className="carousel-slide-title">{slide.title}</p>
            <p className="muted">{slide.text}</p>
          </Carousel.Slide>
        ))}
      </Carousel.Viewport>
    </Carousel.Root>
  )
}
