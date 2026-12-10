import { Component } from '@angular/core'
import { RatingDisplay, RatingDisplayItem } from '@hamur/ui/angular/rating-display/rating-display'

// shadcn has no Rating Display; the content follows the headless Rating Display's demo.
@Component({
  selector: 'ui-rating-display-demo',
  imports: [RatingDisplay, RatingDisplayItem],
  template: `
    <div uiRatingDisplay [value]="4.3">
      @for (star of stars; track star) {
        <span uiRatingDisplayItem [index]="star"></span>
      }
    </div>
  `,
})
export default class Example {
  stars = [1, 2, 3, 4, 5]
}
