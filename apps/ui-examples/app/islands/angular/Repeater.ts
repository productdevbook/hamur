import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Fieldset } from '@hamur/ui-angular/fieldset'
import { Repeater } from '@hamur/ui-angular/repeater'

@Component({
  selector: 'repeater-example',
  imports: [Field, Fieldset, Repeater],
  template: `
    <div
      hamurRepeaterRoot
      class="repeater"
      name="contacts"
      [defaultValue]="contacts"
      [createItem]="createContact"
    >
      <ul hamurRepeaterList #list="hamurRepeaterList" class="repeater-list" aria-label="Contacts">
        @for (row of list.rows(); track row.key) {
          <li hamurRepeaterItem class="repeater-item" [value]="row.item">
            <button hamurRepeaterHandle class="repeater-handle">
              <svg class="repeater-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
              </svg>
            </button>
            <fieldset hamurFieldsetRoot class="repeater-fields">
              <legend hamurFieldsetLegend class="repeater-legend">Contact {{ row.index + 1 }}</legend>
              <div hamurFieldRoot [name]="row.name('name')" class="field">
                <label hamurFieldLabel>Name</label>
                <input hamurFieldControl class="input" />
              </div>
              <div hamurFieldRoot [name]="row.name('email')" class="field">
                <label hamurFieldLabel>Email</label>
                <input hamurFieldControl class="input" type="email" />
              </div>
            </fieldset>
            <button hamurRepeaterRemove class="button repeater-remove">Remove</button>
          </li>
        }
      </ul>
      <div class="row">
        <button hamurRepeaterAdd class="button">Add contact</button>
        <button hamurRepeaterUndo class="button">Undo remove</button>
      </div>
    </div>
  `,
})
export default class Example {
  contacts = [{ id: 'ada' }, { id: 'grace' }]
  added = 0
  createContact = () => ({ id: `contact-${(this.added += 1)}` })
}
