import { Component, signal } from '@angular/core'
import { EmojiPicker, EmojiPickerListContent } from '@hamur/ui-angular/emoji-picker'
import { Popover } from '@hamur/ui-angular/popover'

const labels: Record<string, string> = {
  'smileys-emotion': 'Smileys',
  'people-body': 'People',
  'animals-nature': 'Animals',
  'food-drink': 'Food',
  'travel-places': 'Travel',
  activities: 'Activities',
  objects: 'Objects',
  symbols: 'Symbols',
  flags: 'Flags',
  custom: 'Custom',
}

const partyParrot = {
  id: 'party-parrot',
  name: 'party parrot',
  tags: ['party', 'bird'],
  group: 'custom',
  version: 1,
  src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 22 22%22%3E%3Ccircle cx=%2211%22 cy=%2211%22 r=%2210%22 fill=%22%2322c55e%22/%3E%3C/svg%3E',
}

const loadEmoji = () =>
  import('@hamur/emoji-data/en').then(({ default: data }) => ({
    ...data,
    groups: [
      ...data.groups.map((group) => ({ ...group, label: labels[group.id] ?? group.label })),
      { id: 'custom', label: 'Custom' },
    ],
    emojis: [...data.emojis, partyParrot],
  }))

@Component({
  selector: 'emoji-picker-popover-example',
  imports: [EmojiPicker, EmojiPickerListContent, Popover],
  template: `
    <ng-container hamurPopoverRoot [open]="open()" (openChange)="open.set($event.open)">
      <button hamurPopoverTrigger class="button">{{ chosen() || 'Add a reaction' }}</button>
      <ng-template hamurPopoverPortal>
        <div hamurPopoverPositioner [sideOffset]="8">
          <div hamurPopoverPopup class="popover emoji-picker-popup" aria-label="Reaction">
            <div
              hamurEmojiPickerRoot
              class="emoji-picker"
              [data]="data"
              [columns]="6"
              (emojiSelect)="select($event.emoji.emoji)"
            >
              <input hamurEmojiPickerSearch class="emoji-picker-search" />
              <div hamurEmojiPickerViewport class="emoji-picker-viewport">
                <div hamurEmojiPickerEmpty class="emoji-picker-note">No emoji found</div>
                <div hamurEmojiPickerList class="emoji-picker-list">
                  <ng-template hamurEmojiPickerListContent let-list>
                    @for (group of list.groups; track group.id) {
                      <div hamurEmojiPickerGroup [group]="group" class="emoji-picker-group">
                        <div
                          hamurEmojiPickerGroupLabel
                          [group]="group"
                          class="emoji-picker-group-label"
                        >
                          {{ group.label }}
                        </div>
                        @for (row of group.rows; track row.index) {
                          <div hamurEmojiPickerRow [row]="row" class="emoji-picker-row">
                            @for (cell of row.cells; track cell.key) {
                              <div hamurEmojiPickerItem [cell]="cell" class="emoji-picker-item">
                                @if (cell.custom && cell.entry.src) {
                                  <img [src]="cell.entry.src" alt="" draggable="false" />
                                } @else {
                                  {{ cell.emoji }}
                                }
                              </div>
                            }
                          </div>
                        }
                      </div>
                    }
                  </ng-template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly data = loadEmoji
  readonly open = signal(false)
  readonly chosen = signal('')

  select(emoji: string) {
    this.chosen.set(emoji)
    this.open.set(false)
  }
}
