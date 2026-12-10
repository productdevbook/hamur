import { Carousel } from '@hamur/ui-react/carousel'
import { play } from '../play'

const slides = [
  { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
  { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
  { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  { title: 'Canyon', text: 'A river cut it over millions of years.' },
  { title: 'Forest', text: 'Rain on moss and old cedar.' },
]

export default function CarouselExample() {
  return (
    <Carousel.Root className="carousel" aria-label="Places" {...play('Root')}>
      <div className="carousel-bar">
        <Carousel.Value className="carousel-value" {...play('Value')} />
        <Carousel.Previous
          className="button button-square carousel-arrow carousel-prev"
          {...play('Previous')}
        />
        <Carousel.Next
          className="button button-square carousel-arrow carousel-next"
          {...play('Next')}
        />
      </div>
      <Carousel.Viewport className="carousel-viewport" tabIndex={0} {...play('Viewport')}>
        {slides.map((slide) => (
          <Carousel.Slide key={slide.title} className="carousel-slide" {...play('Slide')}>
            <p className="carousel-slide-title">{slide.title}</p>
            <p className="muted">{slide.text}</p>
          </Carousel.Slide>
        ))}
      </Carousel.Viewport>
      <Carousel.TabList className="carousel-tabs" {...play('TabList')}>
        {(page) => <Carousel.Tab page={page.index} className="carousel-tab" {...play('Tab')} />}
      </Carousel.TabList>
    </Carousel.Root>
  )
}
