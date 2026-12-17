import { Component } from '@angular/core'
import { EmojiPickerListContent } from '@hamur/ui-angular/emoji-picker'
import {
  EmojiPicker,
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerError,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
} from '@hamur/ui/angular/emoji-picker/emoji-picker'

const categories = [
  ['smileys-emotion', '😀'],
  ['people-body', '👋'],
  ['animals-nature', '🐻'],
  ['food-drink', '🍔'],
  ['travel-places', '✈️'],
  ['activities', '⚽'],
  ['objects', '💡'],
  ['symbols', '🔣'],
  ['flags', '🏁'],
] as const

const tones = ['none', 'light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const

const loadEmoji = () => import('@hamur/emoji-data/en').then((module) => module.default)

@Component({
  selector: 'ui-emoji-picker-demo',
  imports: [
    EmojiPickerListContent,
    EmojiPicker,
    EmojiPickerActiveEmoji,
    EmojiPickerCategories,
    EmojiPickerCategory,
    EmojiPickerEmpty,
    EmojiPickerError,
    EmojiPickerGroup,
    EmojiPickerGroupLabel,
    EmojiPickerItem,
    EmojiPickerList,
    EmojiPickerLoading,
    EmojiPickerRow,
    EmojiPickerSearch,
    EmojiPickerSearchClear,
    EmojiPickerSkinTone,
    EmojiPickerSkinToneItem,
    EmojiPickerViewport,
  ],
  template: `
    <div uiEmojiPicker [data]="data">
      <div class="flex items-center gap-1">
        <input uiEmojiPickerSearch placeholder="Search emoji" />
        <button uiEmojiPickerSearchClear></button>
      </div>
      <div uiEmojiPickerCategories>
        @for (category of categories; track category[0]) {
          <button uiEmojiPickerCategory [value]="category[0]">{{ category[1] }}</button>
        }
      </div>
      <div uiEmojiPickerViewport>
        <div uiEmojiPickerLoading>Loading emoji</div>
        <div uiEmojiPickerError>Emoji could not be loaded</div>
        <div uiEmojiPickerEmpty>No emoji found</div>
        <div uiEmojiPickerList>
          <ng-template hamurEmojiPickerListContent let-list>
            @for (group of list.groups; track group.id) {
              <div uiEmojiPickerGroup [group]="group">
                <div uiEmojiPickerGroupLabel [group]="group">{{ group.label }}</div>
                @for (row of group.rows; track row.index) {
                  <div uiEmojiPickerRow [row]="row">
                    @for (cell of row.cells; track cell.key) {
                      <div uiEmojiPickerItem [cell]="cell">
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
      <div class="flex items-center justify-between border-t pt-2">
        <div uiEmojiPickerActiveEmoji></div>
        <div uiEmojiPickerSkinTone>
          @for (tone of tones; track tone) {
            <button uiEmojiPickerSkinToneItem [value]="tone"></button>
          }
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  readonly data = loadEmoji
  readonly categories = categories
  readonly tones = tones
}
