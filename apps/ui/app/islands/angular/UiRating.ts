import { Component } from '@angular/core'
import { Rating, RatingClear, RatingItem, RatingValue } from '@hamur/ui/angular/rating/rating'

// shadcn has no Rating; the content follows the headless Rating's demo.
@Component({
  selector: 'ui-rating-demo',
  imports: [Rating, RatingClear, RatingItem, RatingValue],
  template: `
    <div uiRating aria-label="Rating" [step]="0.5" [defaultValue]="3.5">
      @for (star of stars; track star) {
        <span uiRatingItem [value]="star"></span>
      }
      <span uiRatingValue></span>
      <button uiRatingClear></button>
    </div>
  `,
})
export default class Example {
  stars = [1, 2, 3, 4, 5]
}
