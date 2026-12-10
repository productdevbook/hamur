import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SortableList } from '@hamur/ui-angular/sortable-list'

@Component({
  selector: 'sortable-list-form-example',
  imports: [Form, Field, SortableList],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="priorities" class="field">
        <div hamurFieldLabel class="sortable-list-heading" [nativeLabel]="false">
          Rank what matters most
        </div>
        <div hamurSortableListRoot class="sortable-list" [defaultValue]="criteria">
          <ol hamurSortableListList #list="hamurSortableListList" class="sortable-list-list">
            @for (item of list.items(); track item) {
              <li hamurSortableListItem class="sortable-list-item" [value]="item">
                <button hamurSortableListHandle class="sortable-list-handle">
                  <svg
                    class="sortable-list-icon"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
                  </svg>
                </button>
                <span class="sortable-list-text">{{ item }}</span>
              </li>
            }
          </ol>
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
  criteria = ['Speed', 'Price', 'Quality', 'Support']
  submitted = signal('')

  onFormSubmit(event: Event) {
    const form = event.target as HTMLFormElement
    this.submitted.set([...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&'))
  }
}
