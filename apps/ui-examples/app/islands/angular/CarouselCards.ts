import { Component } from '@angular/core'
import { Carousel } from '@hamur/ui-angular/carousel'

@Component({
  selector: 'carousel-cards-example',
  imports: [Carousel],
  template: `
    <div
      hamurCarouselRoot
      class="carousel carousel-cards"
      aria-label="Articles"
      offscreenSlides="interactive"
      mouseDrag
    >
      <div class="carousel-bar">
        <span hamurCarouselValue class="carousel-value"></span>
        <button
          hamurCarouselPrevious
          class="button button-square carousel-arrow carousel-prev"
        ></button>
        <button
          hamurCarouselNext
          class="button button-square carousel-arrow carousel-next"
        ></button>
      </div>
      <div hamurCarouselViewport class="carousel-viewport">
        @for (article of articles; track article.id) {
          <div hamurCarouselSlide class="carousel-slide">
            <a class="carousel-card" [href]="'#' + article.id">
              <span class="carousel-slide-title">{{ article.title }}</span>
              <span class="muted">{{ article.text }}</span>
            </a>
          </div>
        }
      </div>
    </div>
  `,
})
export default class Example {
  articles = [
    { id: 'scroll-snap', title: 'Scroll snap in practice', text: '6 min read' },
    { id: 'focus', title: 'Where focus should go', text: '4 min read' },
    { id: 'motion', title: 'Motion people can stop', text: '5 min read' },
    { id: 'targets', title: 'Targets big enough to hit', text: '3 min read' },
    { id: 'names', title: 'Names a screen reader says', text: '7 min read' },
    { id: 'tabs', title: 'Tabs that pick a slide', text: '4 min read' },
  ]
}
