import { Component, signal } from '@angular/core'
import { addRecent } from '@hamur/ui-core'
import { EmojiPicker, EmojiPickerListContent } from '@hamur/ui-angular/emoji-picker'
import { emojiData } from '../../assets/emoji-picker-data'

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
  readonly data = emojiData
  readonly categories = [
    ['smileys', 'Smileys'],
    ['people', 'People'],
    ['food', 'Food'],
    ['flags', 'Flags'],
    ['custom', 'Custom'],
  ]
  readonly tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const
  readonly recent = signal<string[]>([])
  readonly last = signal('none')

  select(emoji: { name: string; value: string }) {
    this.last.set(emoji.name)
    this.recent.update((list) => addRecent(list, emoji.value, 16))
  }
}
