import { Component, signal } from '@angular/core'
import { addRecent } from '@hamur/ui-core'
import { EmojiPicker, EmojiPickerListContent } from '@hamur/ui-angular/emoji-picker'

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
  selector: 'emoji-picker-example',
  imports: [EmojiPicker, EmojiPickerListContent],
  template: `
    <div class="stack">
      <div
        hamurEmojiPickerRoot
        class="emoji-picker"
        [data]="data"
        [recent]="recent()"
        (emojiSelect)="select($event.emoji)"
      >
        <div class="emoji-picker-bar">
          <input hamurEmojiPickerSearch class="emoji-picker-search" />
          <button hamurEmojiPickerSearchClear class="emoji-picker-clear">Clear</button>
        </div>
        <div hamurEmojiPickerCategories class="emoji-picker-categories">
          @for (category of categories; track category[0]) {
            <button hamurEmojiPickerCategory [value]="category[0]" class="emoji-picker-category">
              {{ category[1] }}
            </button>
          }
        </div>
        <div hamurEmojiPickerViewport class="emoji-picker-viewport">
          <div hamurEmojiPickerLoading class="emoji-picker-note">Loading emoji</div>
          <div hamurEmojiPickerError class="emoji-picker-note">Emoji could not be loaded</div>
          <div hamurEmojiPickerEmpty class="emoji-picker-note">No emoji found</div>
          <div hamurEmojiPickerList class="emoji-picker-list">
            <ng-template hamurEmojiPickerListContent let-list>
              @for (group of list.groups; track group.id) {
                <div hamurEmojiPickerGroup [group]="group" class="emoji-picker-group">
                  <div hamurEmojiPickerGroupLabel [group]="group" class="emoji-picker-group-label">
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
        <div class="emoji-picker-footer">
          <div hamurEmojiPickerActiveEmoji class="emoji-picker-active"></div>
          <div hamurEmojiPickerSkinTone class="emoji-picker-tones">
            @for (tone of tones; track tone) {
              <button hamurEmojiPickerSkinToneItem [value]="tone" class="emoji-picker-tone"></button>
            }
          </div>
        </div>
      </div>
      <p class="muted">
        Last emoji: <span id="emoji-picker-last">{{ last() }}</span>
      </p>
    </div>
  `,
})
export default class Example {
  readonly data = loadEmoji
  readonly categories = Object.entries(labels)
  readonly tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const
  readonly recent = signal<string[]>([])
  readonly last = signal('none')

  select(emoji: { name: string; value: string }) {
    this.last.set(emoji.name)
    this.recent.update((list) => addRecent(list, emoji.value, 16))
  }
}
