import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SegmentGroup } from '@hamur/ui-angular/segment-group'

@Component({
  selector: 'segment-group-form-example',
  imports: [Form, Field, SegmentGroup],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="view" class="field">
        <div hamurFieldLabel class="segment-group-label" [nativeLabel]="false">Default view</div>
        <div hamurSegmentGroupRoot class="segment-group" defaultValue="week">
          <span hamurSegmentGroupIndicator class="segment-group-indicator"></span>
          @for (view of views; track view.value) {
            <span hamurSegmentGroupItem class="segment-group-item" [value]="view.value">
              {{ view.label }}
            </span>
          }
        </div>
      </div>
      <div class="row">
        <button class="button" type="submit">Save</button>
        <button class="button" type="reset" (click)="submitted.set('')">Reset</button>
      </div>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  views = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ]
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
