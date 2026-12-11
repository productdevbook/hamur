import { Carousel } from '@hamur/ui-react/carousel'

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
    <Carousel.Root className="carousel carousel-multiple" aria-label="New arrivals">
      <div className="carousel-bar">
        <Carousel.Value className="carousel-value" />
        <Carousel.Previous className="button button-square carousel-arrow carousel-prev" />
        <Carousel.Next className="button button-square carousel-arrow carousel-next" />
      </div>
      <Carousel.Viewport className="carousel-viewport" tabIndex={0}>
        {items.map((item) => (
          <Carousel.Slide key={item} className="carousel-slide">
            <p className="carousel-slide-title">{item}</p>
          </Carousel.Slide>
        ))}
      </Carousel.Viewport>
      <Carousel.TabList className="carousel-tabs">
        {(page) => <Carousel.Tab page={page.index} className="carousel-tab" />}
      </Carousel.TabList>
    </Carousel.Root>
  )
}
