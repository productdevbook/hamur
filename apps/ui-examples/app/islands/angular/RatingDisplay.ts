import { Component } from '@angular/core'
import { RatingDisplay } from '@hamur/ui-angular/rating-display'

@Component({
  selector: 'rating-display-example',
  imports: [RatingDisplay],
  template: `
    <div class="rating-summary">
      <div hamurRatingDisplayRoot class="rating" [value]="4.3">
        @for (star of stars; track star) {
          <span hamurRatingDisplayItem [index]="star" class="rating-item"></span>
        }
      </div>
      <p class="muted"><span aria-hidden="true">4.3 · </span>128 reviews</p>
    </div>
  `,
})
export default class Example {
  stars = [1, 2, 3, 4, 5]
}
