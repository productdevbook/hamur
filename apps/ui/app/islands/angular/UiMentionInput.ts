import { Component } from '@angular/core'
import {
  MentionInput,
  MentionInputCollection,
  MentionInputEmpty,
  MentionInputInput,
  MentionInputItem,
  MentionInputList,
  MentionInputPopup,
  MentionInputPortal,
  MentionInputPositioner,
} from '@hamur/ui/angular/mention-input/mention-input'

interface Person {
  label: string
  handle: string
}

const people: Person[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
  { label: 'Farah Haddad', handle: 'farah' },
]

@Component({
  selector: 'ui-mention-input-demo',
  imports: [
    MentionInput,
    MentionInputCollection,
    MentionInputEmpty,
    MentionInputInput,
    MentionInputItem,
    MentionInputList,
    MentionInputPopup,
    MentionInputPortal,
    MentionInputPositioner,
  ],
  template: `
    <ng-container uiMentionInput [items]="people" [itemToInsertText]="insertText">
      <textarea
        uiMentionInputInput
        aria-label="Comment"
        placeholder="Leave a comment. Type @ to mention a teammate."
        class="w-md max-w-full"
      ></textarea>
      <ng-template uiMentionInputPortal>
        <div uiMentionInputPositioner>
          <div uiMentionInputPopup>
            <div uiMentionInputEmpty>No teammates found.</div>
            <div uiMentionInputList aria-label="Teammates">
              <ng-template uiMentionInputCollection let-person>
                <div uiMentionInputItem [value]="person">
                  {{ person.label }}
                  <span class="ms-auto text-xs text-muted-foreground">@{{ person.handle }}</span>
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
  readonly people = people
  readonly insertText = (person: Person, trigger: string) => `${trigger}${person.handle}`
}
