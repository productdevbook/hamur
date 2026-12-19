import { Component, signal } from '@angular/core'
import { Switch } from '@hamur/ui-angular/switch'

@Component({
  selector: 'switch-form-example',
  imports: [Switch],
  template: `
    <form class="stack" (submit)="onSubmit($event)">
      <label class="row">
        <span
          hamurSwitchRoot
          aria-label="Security alerts"
          class="switch"
          name="alerts"
          value="on"
          uncheckedValue="off"
          [defaultChecked]="true"
        >
          <span hamurSwitchThumb class="thumb"></span>
        </span>
        Security alerts
      </label>
      <label class="row">
        <span
          hamurSwitchRoot
          aria-label="Weekly digest"
          class="switch"
          name="digest"
          value="weekly"
        >
          <span hamurSwitchThumb class="thumb"></span>
        </span>
        Weekly digest
      </label>
      <button class="button" type="submit">Save</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  submitted = signal('')

  onSubmit(event: SubmitEvent) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
