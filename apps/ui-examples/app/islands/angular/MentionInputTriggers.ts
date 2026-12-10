import { Component, signal } from '@angular/core'
import { MentionInput, type MentionInputQueryChangeEvent } from '@hamur/ui-angular/mention-input'

@Component({
  selector: 'mention-input-triggers-example',
  imports: [MentionInput],
  template: `
    <ng-container
      hamurMentionInputRoot
      [trigger]="triggers"
      [items]="trigger() === '#' ? channels : people"
      (queryChange)="onQueryChange($event)"
    >
      <label class="field">
        <span class="select-label">Message</span>
        <textarea
          hamurMentionInputInput
          class="textarea mention-input"
          placeholder="Type @ for people, # for channels"
        ></textarea>
      </label>
      <ng-template hamurMentionInputPortal>
        <div hamurMentionInputPositioner class="select-positioner" [sideOffset]="6">
          <div hamurMentionInputPopup class="select-popup mention-input-popup">
            <div hamurMentionInputEmpty class="combobox-empty">No matches.</div>
            <div
              hamurMentionInputList
              [attr.aria-label]="trigger() === '#' ? 'Channels' : 'People'"
              class="select-list"
            >
              <ng-template hamurMentionInputCollection let-item>
                <div hamurMentionInputItem [value]="item" class="select-item plain">
                  {{ trigger() === '#' ? '#' + item : item }}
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
  readonly people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
  readonly channels = ['general', 'design', 'engineering', 'releases', 'random']
  readonly triggers = ['@', '#']
  readonly trigger = signal('@')

  onQueryChange({ query }: MentionInputQueryChangeEvent) {
    if (query) this.trigger.set(query.trigger)
  }
}
