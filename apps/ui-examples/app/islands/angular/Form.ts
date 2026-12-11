import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { Switch } from '@hamur/ui-angular/switch'

@Component({
  selector: 'form-example',
  imports: [Form, Field, Switch],
  template: `
    <form hamurForm class="stack" (formSubmit)="values.set($event.values)">
      <div hamurFieldRoot name="name" class="field">
        <label hamurFieldLabel>Name</label>
        <input hamurFieldControl class="input" required placeholder="Ada Lovelace" />
        <div hamurFieldError class="error"></div>
      </div>
      <div hamurFieldRoot name="news" class="field">
        <label hamurFieldLabel class="row">
          <span hamurSwitchRoot class="switch"><span hamurSwitchThumb class="thumb"></span></span>
          Send me the newsletter
        </label>
      </div>
      <button class="button" type="submit">Subscribe</button>
      @if (values()) {
        <pre class="output">{{ json() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  values = signal<unknown>(null)
  json = () => JSON.stringify(this.values())
}
