import { Component } from '@angular/core'
import { Rating } from '@hamur/ui-angular/rating'

@Component({
  selector: 'rating-read-only-example',
  imports: [Rating],
  template: `
    <div class="stack">
      <div class="field">
        <span id="rating-read-only-label" class="rating-label">Your last rating (read-only)</span>
        <div
          hamurRatingRoot
          class="rating"
          readOnly
          [defaultValue]="4"
          aria-labelledby="rating-read-only-label"
        >
          @for (star of stars; track star) {
            <span hamurRatingItem [value]="star" class="rating-item"></span>
          }
          <span hamurRatingValue class="rating-value"></span>
        </div>
      </div>
      <div class="field">
        <span id="rating-disabled-label" class="rating-label">
          Delivery (disabled until it arrives)
        </span>
        <div
          hamurRatingRoot
          class="rating"
          disabled
          [defaultValue]="2"
          aria-labelledby="rating-disabled-label"
        >
          @for (star of stars; track star) {
            <span hamurRatingItem [value]="star" class="rating-item"></span>
          }
          <span hamurRatingValue class="rating-value"></span>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  stars = [1, 2, 3, 4, 5]
}
