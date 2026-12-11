import { Component } from '@angular/core'
import { Carousel } from '@hamur/ui-angular/carousel'

@Component({
  selector: 'carousel-loop-example',
  imports: [Carousel],
  template: `
    <div hamurCarouselRoot class="carousel" aria-label="Places" loop>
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
    </div>
  `,
})
export default class Example {
  slides = [
    { title: 'Dunes', text: 'Wind sets the shape of the sand.' },
    { title: 'Glacier', text: 'Ice that moves a few metres a year.' },
    { title: 'Harbor', text: 'Boats in at dusk, out before dawn.' },
  ]
}
