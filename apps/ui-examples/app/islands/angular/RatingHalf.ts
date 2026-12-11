import { Component, signal } from '@angular/core'
import { Rating } from '@hamur/ui-angular/rating'

@Component({
  selector: 'rating-half-example',
  imports: [Rating],
  template: `
    <div class="field">
      <span id="rating-half-label" class="rating-label">Sound quality</span>
      <div
        hamurRatingRoot
        class="rating"
        [step]="0.5"
        [value]="value()"
        (valueChange)="value.set($event.value)"
        (previewValueChange)="preview.set($event.value)"
        aria-labelledby="rating-half-label"
      >
        @for (star of stars; track star) {
          <span hamurRatingItem [value]="star" class="rating-item"></span>
        }
        <span hamurRatingValue class="rating-value"></span>
      </div>
      <p class="muted">Value: {{ value() ?? 'none' }}. Preview: {{ preview() ?? 'none' }}.</p>
    </div>
  `,
})
export default class Example {
  stars = [1, 2, 3, 4, 5]
  value = signal<number | null>(2.5)
  preview = signal<number | null>(null)
}
