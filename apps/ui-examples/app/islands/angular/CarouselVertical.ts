import { Component } from '@angular/core'
import { Carousel } from '@hamur/ui-angular/carousel'

@Component({
  selector: 'carousel-vertical-example',
  imports: [Carousel],
  template: `
    <div
      hamurCarouselRoot
      class="carousel carousel-vertical"
      aria-label="Places"
      orientation="vertical"
    >
      <div class="carousel-side">
        <button
          hamurCarouselPrevious
          class="button button-square carousel-arrow carousel-prev"
        ></button>
        <div hamurCarouselTabList #tabs="hamurCarouselTabList" class="carousel-tabs">
          @for (page of tabs.pages(); track page.index) {
            <button hamurCarouselTab [page]="page.index" class="carousel-tab"></button>
          }
        </div>
        <button
          hamurCarouselNext
          class="button button-square carousel-arrow carousel-next"
        ></button>
      </div>
      <div hamurCarouselViewport class="carousel-viewport" tabindex="0">
        @for (slide of slides; track slide.title) {
          <div hamurCarouselSlide class="carousel-slide">
            <p class="carousel-slide-title">{{ slide.title }}</p>
            <p class="muted">{{ slide.text }}</p>
          </div>
        }
      </div>
    </div>
  `,
})
export default class Example {
  slides = [
    { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
    { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
    { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
    { title: 'Canyon', text: 'A river cut it over millions of years.' },
  ]
}
