import { Component, signal } from '@angular/core'
import { Carousel, type CarouselValueChangeEvent } from '@hamur/ui-angular/carousel'

@Component({
  selector: 'carousel-controlled-example',
  imports: [Carousel],
  template: `
    <div class="stack">
      <div
        hamurCarouselRoot
        class="carousel"
        aria-label="Places"
        [value]="value()"
        (valueChange)="onValueChange($event)"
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
        <div hamurCarouselViewport class="carousel-viewport" tabindex="0">
          @for (slide of slides; track slide.title) {
            <div hamurCarouselSlide class="carousel-slide">
              <p class="carousel-slide-title">{{ slide.title }}</p>
              <p class="muted">{{ slide.text }}</p>
            </div>
          }
        </div>
      </div>
      <div class="carousel-bar">
        <button type="button" class="button" (click)="value.set(0)">First</button>
        <button type="button" class="button" (click)="value.set(slides.length - 1)">Last</button>
      </div>
      <p class="muted">Value {{ value() }} · {{ reason() }}</p>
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
  value = signal(0)
  reason = signal('none yet')
  onValueChange(event: CarouselValueChangeEvent) {
    this.value.set(event.value)
    this.reason.set(event.details.reason)
  }
}
