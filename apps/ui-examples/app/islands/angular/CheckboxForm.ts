import { Component, signal } from '@angular/core'
import { Checkbox } from '@hamur/ui-angular/checkbox'

@Component({
  selector: 'checkbox-form-example',
  imports: [Checkbox],
  template: `
    <form class="stack" (submit)="onSubmit($event)">
      <div class="checkbox-tree" role="group" aria-label="Email me about">
        @for (topic of topics; track topic.value) {
          <label class="row">
            <span
              hamurCheckboxRoot
              [attr.aria-label]="topic.label"
              class="checkbox"
              name="topics"
              [value]="topic.value"
              [defaultChecked]="topic.checked"
            >
              <span hamurCheckboxIndicator class="checkbox-indicator">✓</span>
            </span>
            {{ topic.label }}
          </label>
        }
      </div>
      <button class="button" type="submit">Subscribe</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  topics = [
    { value: 'releases', label: 'Product releases', checked: true },
    { value: 'security', label: 'Security advisories', checked: true },
    { value: 'events', label: 'Community events', checked: false },
  ]
  submitted = signal('')

  onSubmit(event: SubmitEvent) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    this.submitted.set(
      [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&') || 'no topics',
    )
  }
}
