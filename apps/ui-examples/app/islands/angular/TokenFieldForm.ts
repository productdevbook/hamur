import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { TokenField } from '@hamur/ui-angular/token-field'

interface Entry {
  label: string
  handle: string
}

type Segment = { type: string; text: string; value?: unknown }

const people: Entry[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
]

const toToken = (person: Entry) => ({
  text: `@${person.handle}`,
  kind: 'person',
  value: person.handle,
})

const toIds = (value: readonly Segment[]) =>
  value
    .filter((segment) => segment.type === 'token')
    .map((segment) => segment.value)
    .join(',')

const read = (form: HTMLFormElement) =>
  [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')

@Component({
  selector: 'token-field-form-example',
  imports: [Field, Form, TokenField],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurFieldRoot name="to" class="field">
        <div hamurFieldLabel [nativeLabel]="false">To</div>
        <ng-container
          hamurTokenFieldRoot
          placeholder="Type &#64; to pick people"
          required
          [items]="people"
          [itemToToken]="toToken"
          [getFormValue]="toIds"
        >
          <div
            hamurTokenFieldInput
            class="token-field"
          ></div>
          <ng-template hamurTokenFieldPortal>
            <div hamurTokenFieldPositioner class="select-positioner" [sideOffset]="6">
              <div hamurTokenFieldPopup class="select-popup token-field-popup">
                <div hamurTokenFieldEmpty class="combobox-empty">No matches.</div>
                <div hamurTokenFieldList aria-label="People" class="select-list">
                  <ng-template hamurTokenFieldCollection let-person>
                    <div hamurTokenFieldItem [value]="person" class="select-item plain">
                      {{ person.label }}
                    </div>
                  </ng-template>
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
        <div hamurFieldError class="error" match="valueMissing">Pick at least one person.</div>
      </div>
      <div class="row">
        <button class="button" type="submit">Send</button>
        <button class="button" type="reset">Reset</button>
      </div>
      @if (submitted()) {
        <pre class="token-field-output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  readonly people = people
  readonly toToken = toToken
  readonly toIds = toIds
  readonly submitted = signal('')

  onFormSubmit(event: Event) {
    this.submitted.set(read(event.target as HTMLFormElement))
  }
}
