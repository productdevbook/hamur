import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { Rating } from '@hamur/ui-angular/rating'

@Component({
  selector: 'rating-form-example',
  imports: [Form, Field, Rating],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="stay" class="field">
        <label hamurFieldLabel class="rating-label">Rate your stay</label>
        <div hamurRatingRoot class="rating" required>
          @for (star of stars; track star) {
            <span hamurRatingItem [value]="star" class="rating-item"></span>
          }
        </div>
        <p hamurFieldDescription class="muted">From 1 star (poor) to 5 (excellent).</p>
        <div hamurFieldError class="error" match="valueMissing">
          Choose a rating before you send.
        </div>
      </div>
      <button class="button" type="submit">Send</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  stars = [1, 2, 3, 4, 5]
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
