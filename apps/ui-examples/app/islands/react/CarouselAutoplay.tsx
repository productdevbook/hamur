import { Carousel } from '@hamur/ui-react/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
  { title: 'Forest', text: 'Rain on moss and old cedar.' },
]

export default function CarouselAutoplayExample() {
  return (
    <div className="stack">
      <Carousel.Root className="carousel" aria-label="Places" autoplay loop>
        <div className="carousel-bar">
          <Carousel.AutoplayControl className="button button-square carousel-play" />
          <Carousel.Value className="carousel-value" />
          <Carousel.Previous className="button button-square carousel-arrow carousel-prev" />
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
        <Carousel.TabList className="carousel-tabs">
          {(page) => <Carousel.Tab page={page.index} className="carousel-tab" />}
        </Carousel.TabList>
      </Carousel.Root>
      <p className="muted">
        A new slide every five seconds. It waits while the pointer is over it, stops when the
        keyboard moves into it, and starts stopped when your system asks for reduced motion.
      </p>
    </div>
  )
}
