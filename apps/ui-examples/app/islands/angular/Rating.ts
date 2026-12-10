import { Component } from '@angular/core'
import { Rating } from '@hamur/ui-angular/rating'

@Component({
  selector: 'rating-example',
  imports: [Rating],
  template: `
    <div class="field">
      <span id="rating-recipe-label" class="rating-label">Rate this recipe</span>
      <div hamurRatingRoot class="rating" [defaultValue]="3" aria-labelledby="rating-recipe-label">
        @for (star of stars; track star) {
          <span hamurRatingItem [value]="star" class="rating-item"></span>
        }
        <span hamurRatingValue class="rating-value"></span>
        <button hamurRatingClear class="button rating-clear">Clear</button>
      </div>
    </div>
  `,
})
export default class Example {
  stars = [1, 2, 3, 4, 5]
}
