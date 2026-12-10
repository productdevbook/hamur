import { Component } from '@angular/core'
import { Carousel } from '@hamur/ui-angular/carousel'

@Component({
  selector: 'carousel-thumbnails-example',
  imports: [Carousel],
  template: `
    <div hamurCarouselRoot class="carousel" aria-label="Places">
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
        @for (slide of slides; track slide.title) {
          <div hamurCarouselSlide class="carousel-slide">
            <p class="carousel-slide-title">{{ slide.title }}</p>
            <p class="muted">{{ slide.text }}</p>
          </div>
        }
      </div>
      <div hamurCarouselTabList class="carousel-thumbs">
        @for (slide of slides; track slide.title; let index = $index) {
          <button hamurCarouselTab [page]="index" class="carousel-thumb">{{ slide.title }}</button>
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
    { title: 'Forest', text: 'Rain on moss and old cedar.' },
  ]
}
