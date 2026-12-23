import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SaveBar } from '@hamur/ui-angular/save-bar'

@Component({
  selector: 'save-bar-example',
  imports: [Form, Field, SaveBar],
  template: `
    <div class="save-bar-demo">
      <div class="save-bar-frame" role="region" aria-label="Account settings" tabindex="0">
        <div class="save-bar-forms">
          <form hamurForm id="save-bar-profile" class="stack" [submitAction]="save">
            <h3 class="save-bar-heading">Profile</h3>
            <div hamurFieldRoot name="name" class="field">
              <label hamurFieldLabel>Name</label>
              <input hamurFieldControl class="input" required defaultValue="Ada Lovelace" />
              <div hamurFieldError class="error"></div>
            </div>
            <div hamurFieldRoot name="title" class="field">
              <label hamurFieldLabel>Job title</label>
              <input hamurFieldControl class="input" defaultValue="Engineer" />
              <div hamurFieldError class="error"></div>
            </div>
          </form>
          <form hamurForm id="save-bar-billing" class="stack" [submitAction]="save">
            <h3 class="save-bar-heading">Billing</h3>
            <div hamurFieldRoot name="city" class="field">
              <label hamurFieldLabel>City</label>
              <input hamurFieldControl class="input" required defaultValue="London" />
              <div hamurFieldError class="error"></div>
            </div>
          </form>
        </div>
        <ng-container hamurSaveBarRoot [forms]="forms">
          <div hamurSaveBarStatus></div>
          <div hamurSaveBarBar class="save-bar">
            <p class="save-bar-message">Unsaved changes</p>
            <button hamurSaveBarDiscard class="button">Discard</button>
            <button hamurSaveBarSave class="button save-bar-primary">Save</button>
          </div>
        </ng-container>
      </div>
    </div>
  `,
})
export default class Example {
  readonly forms = ['save-bar-profile', 'save-bar-billing']
  save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))
}
