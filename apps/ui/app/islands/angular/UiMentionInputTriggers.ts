import { Component, signal } from '@angular/core'
import type { MentionInputQueryChangeEvent } from '@hamur/ui-angular/mention-input'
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

const people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
const channels = ['general', 'design', 'engineering', 'releases', 'random']

// The popup lists people after @ and channels after #: the app swaps `items` on the query's trigger.
@Component({
  selector: 'ui-mention-input-triggers-demo',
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
    <ng-container
      uiMentionInput
      [trigger]="triggers"
      [items]="trigger() === '#' ? channels : people"
      (queryChange)="onQueryChange($event)"
    >
      <textarea
        uiMentionInputInput
        aria-label="Message"
        placeholder="Message the team. Type @ for people, # for channels."
        class="w-md max-w-full"
      ></textarea>
      <ng-template uiMentionInputPortal>
        <div uiMentionInputPositioner>
          <div uiMentionInputPopup>
            <div uiMentionInputEmpty>No matches.</div>
            <div uiMentionInputList [attr.aria-label]="trigger() === '#' ? 'Channels' : 'People'">
              <ng-template uiMentionInputCollection let-item>
                <div uiMentionInputItem [value]="item">{{ item }}</div>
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
  readonly channels = channels
  readonly triggers = ['@', '#']
  readonly trigger = signal('@')

  onQueryChange({ query }: MentionInputQueryChangeEvent) {
    if (query) this.trigger.set(query.trigger)
  }
}
