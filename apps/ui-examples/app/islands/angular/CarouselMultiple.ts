import { Component } from '@angular/core'
import { Carousel } from '@hamur/ui-angular/carousel'

@Component({
  selector: 'carousel-multiple-example',
  imports: [Carousel],
  template: `
    <div hamurCarouselRoot class="carousel carousel-multiple" aria-label="New arrivals">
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
      <div hamurCarouselViewport class="carousel-viewport" tabindex="0">
        @for (item of items; track item) {
          <div hamurCarouselSlide class="carousel-slide">
            <p class="carousel-slide-title">{{ item }}</p>
          </div>
        }
      </div>
      <div hamurCarouselTabList #tabs="hamurCarouselTabList" class="carousel-tabs">
        @for (page of tabs.pages(); track page.index) {
          <button hamurCarouselTab [page]="page.index" class="carousel-tab"></button>
        }
      </div>
    </div>
  `,
})
export default class Example {
  items = [
    'Linen shirt',
    'Wool scarf',
    'Canvas tote',
    'Leather belt',
    'Cotton socks',
    'Rain jacket',
    'Knit beanie',
    'Denim cap',
  ]
}
