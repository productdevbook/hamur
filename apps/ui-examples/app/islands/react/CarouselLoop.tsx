import { Carousel } from '@hamur/ui-react/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
]

export default function CarouselLoopExample() {
  return (
    <Carousel.Root className="carousel" aria-label="Places" loop>
      <div className="carousel-bar">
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
    </Carousel.Root>
  )
}
