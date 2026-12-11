import { Component } from '@angular/core'
import { Carousel } from '@hamur/ui-angular/carousel'

@Component({
  selector: 'carousel-autoplay-example',
  imports: [Carousel],
  template: `
    <div class="stack">
      <div hamurCarouselRoot class="carousel" aria-label="Places" autoplay loop>
        <div class="carousel-bar">
          <button hamurCarouselAutoplayControl class="button button-square carousel-play"></button>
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
        <div hamurCarouselTabList #tabs="hamurCarouselTabList" class="carousel-tabs">
          @for (page of tabs.pages(); track page.index) {
            <button hamurCarouselTab [page]="page.index" class="carousel-tab"></button>
          }
        </div>
      </div>
      <p class="muted">
        A new slide every five seconds. It waits while the pointer is over it, stops when the
        keyboard moves into it, and starts stopped when your system asks for reduced motion.
      </p>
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
