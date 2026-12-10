import { Component } from '@angular/core'
import { MentionInput } from '@hamur/ui-angular/mention-input'

interface Person {
  label: string
  handle: string
}

@Component({
  selector: 'mention-input-example',
  imports: [MentionInput],
  template: `
    <ng-container hamurMentionInputRoot [items]="people" [itemToInsertText]="insertText">
      <label class="field">
        <span class="select-label">Comment</span>
        <textarea
          hamurMentionInputInput
          class="textarea mention-input"
          placeholder="Type @ to mention a teammate"
        ></textarea>
      </label>
      <ng-template hamurMentionInputPortal>
        <div hamurMentionInputPositioner class="select-positioner" [sideOffset]="6">
          <div hamurMentionInputPopup class="select-popup mention-input-popup">
            <div hamurMentionInputEmpty class="combobox-empty">No teammates found.</div>
            <div hamurMentionInputList aria-label="Teammates" class="select-list">
              <ng-template hamurMentionInputCollection let-person>
                <div hamurMentionInputItem [value]="person" class="select-item mention-input-item">
                  {{ person.label }}
                  <span class="mention-input-handle">&#64;{{ person.handle }}</span>
                </div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  people: Person[] = [
    { label: 'Alice Johnson', handle: 'alice' },
    { label: 'Ben Okafor', handle: 'ben' },
    { label: 'Chloé Martin', handle: 'chloe' },
    { label: 'Dmitri Ivanov', handle: 'dmitri' },
    { label: 'Emma Larsen', handle: 'emma' },
    { label: 'Farah Haddad', handle: 'farah' },
  ]

  insertText = (person: Person, trigger: string) => `${trigger}${person.handle}`
}
