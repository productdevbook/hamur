import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SaveBar } from '@hamur/ui-angular/save-bar'

@Component({
  selector: 'save-bar-action-example',
  imports: [Form, Field, SaveBar],
  template: `
    <div class="save-bar-demo">
      <div class="save-bar-frame" role="region" aria-label="Shop settings" tabindex="0">
        <div class="save-bar-forms">
          <form hamurForm id="save-bar-shop" class="stack">
            <h3 class="save-bar-heading">Shop</h3>
            <div hamurFieldRoot name="shop" class="field">
              <label hamurFieldLabel>Shop name</label>
              <input hamurFieldControl class="input" required defaultValue="Corner Bakery" />
              <div hamurFieldError class="error"></div>
            </div>
          </form>
          <form hamurForm id="save-bar-address" class="stack">
            <h3 class="save-bar-heading">Web address</h3>
            <div hamurFieldRoot name="slug" class="field">
              <label hamurFieldLabel>Address</label>
              <input hamurFieldControl class="input" required defaultValue="corner-bakery" />
              <p hamurFieldDescription class="muted">Try “admin” to see an error.</p>
              <div hamurFieldError class="error"></div>
            </div>
          </form>
        </div>
        <ng-container hamurSaveBarRoot [forms]="forms" [saveAction]="saveAction">
          <div hamurSaveBarStatus></div>
          <div hamurSaveBarBar class="save-bar">
            <p class="save-bar-message">Unsaved changes</p>
            <button hamurSaveBarDiscard class="button">Discard</button>
            <button hamurSaveBarSave class="button save-bar-primary">Save</button>
          </div>
        </ng-container>
      </div>
      <output class="output save-bar-log">{{ saved() }}</output>
    </div>
  `,
})
export default class Example {
  readonly forms = ['save-bar-shop', 'save-bar-address']
  saved = signal('')

  saveAction = async (values: Record<string, unknown>) => {
    await new Promise((resolve) => setTimeout(resolve, 800))
    if (values['slug'] === 'admin') {
      return { errors: { slug: 'This address is taken.' } }
    }
    this.saved.set(JSON.stringify(values))
    return undefined
  }
}
