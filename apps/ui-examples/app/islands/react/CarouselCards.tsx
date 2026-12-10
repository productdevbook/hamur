import { Carousel } from '@hamur/ui-react/carousel'

const articles = [
  { id: 'scroll-snap', title: 'Scroll snap in practice', text: '6 min read' },
  { id: 'focus', title: 'Where focus should go', text: '4 min read' },
  { id: 'motion', title: 'Motion people can stop', text: '5 min read' },
  { id: 'targets', title: 'Targets big enough to hit', text: '3 min read' },
  { id: 'names', title: 'Names a screen reader says', text: '7 min read' },
  { id: 'tabs', title: 'Tabs that pick a slide', text: '4 min read' },
]

export default function CarouselCardsExample() {
  return (
    <Carousel.Root
      className="carousel carousel-cards"
      aria-label="Articles"
      offscreenSlides="interactive"
      mouseDrag
    >
      <div className="carousel-bar">
        <Carousel.Value className="carousel-value" />
        <Carousel.Previous className="button button-square carousel-arrow carousel-prev" />
        <Carousel.Next className="button button-square carousel-arrow carousel-next" />
      </div>
      <Carousel.Viewport className="carousel-viewport">
        {articles.map((article) => (
          <Carousel.Slide key={article.id} className="carousel-slide">
            <a className="carousel-card" href={`#${article.id}`}>
              <span className="carousel-slide-title">{article.title}</span>
              <span className="muted">{article.text}</span>
            </a>
          </Carousel.Slide>
        ))}
      </Carousel.Viewport>
    </Carousel.Root>
  )
}
