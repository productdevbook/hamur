import { Component } from '@angular/core'
import { RatingDisplay } from '@hamur/ui-angular/rating-display'

@Component({
  selector: 'rating-display-halves-example',
  imports: [RatingDisplay],
  template: `
    <div class="stack">
      @for (row of rows; track row.name) {
        <div class="rating-summary">
          <strong class="rating-name">{{ row.name }}</strong>
          <div hamurRatingDisplayRoot class="rating" [value]="row.value" [max]="row.max">
            @for (star of row.stars; track star) {
              <span hamurRatingDisplayItem [index]="star" class="rating-item"></span>
            }
          </div>
          <p class="muted">{{ row.note }}</p>
        </div>
      }
    </div>
  `,
})
export default class Example {
  rows = [
    { name: 'Trail shoes', value: 4.5, max: 5, stars: [1, 2, 3, 4, 5], note: '212 reviews' },
    { name: 'Rain jacket', value: 3.5, max: 5, stars: [1, 2, 3, 4, 5], note: '64 reviews' },
    { name: 'Route difficulty', value: 2, max: 3, stars: [1, 2, 3], note: 'Moderate' },
  ]
}
