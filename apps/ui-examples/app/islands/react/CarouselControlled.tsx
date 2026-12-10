import * as React from 'react'
import { Carousel } from '@hamur/ui-react/carousel'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
  { title: 'Forest', text: 'Rain on moss and old cedar.' },
]

export default function CarouselControlledExample() {
  const [value, setValue] = React.useState(0)
  const [reason, setReason] = React.useState('none yet')
  return (
    <div className="stack">
      <Carousel.Root
        className="carousel"
        aria-label="Places"
        value={value}
        onValueChange={(next, details) => {
          setValue(next)
          setReason(details.reason)
        }}
      >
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
      <div className="carousel-bar">
        <button type="button" className="button" onClick={() => setValue(0)}>
          First
        </button>
        <button type="button" className="button" onClick={() => setValue(slides.length - 1)}>
          Last
        </button>
      </div>
      <p className="muted">
        Value {value} · {reason}
      </p>
    </div>
  )
}
