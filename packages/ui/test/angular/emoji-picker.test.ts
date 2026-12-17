import '@angular/compiler'
import { afterEach, describe, it } from 'vitest'
import { EmojiPickerListContent } from '@hamur/ui-angular/emoji-picker'
import {
  EmojiPicker,
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
} from '../../angular/emoji-picker/emoji-picker.ts'
import * as styles from '../../styles/emoji-picker.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import {
  data,
  expectPicker,
  expectSearch,
  expectSelection,
  tones,
} from '../emoji-picker-fixture.ts'
import { renderTemplate } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
  EmojiPickerListContent,
  EmojiPicker,
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
]

const classNames = {
  root: cn(styles.emojiPickerClassName, 'mt-7'),
  search: styles.emojiPickerSearchClassName,
  searchClear: cn(
    buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
    styles.emojiPickerSearchClearClassName,
  ),
  categories: styles.emojiPickerCategoriesClassName,
  category: styles.emojiPickerCategoryClassName,
  viewport: styles.emojiPickerViewportClassName,
  empty: styles.emojiPickerEmptyClassName,
  list: styles.emojiPickerListClassName,
  groupLabel: styles.emojiPickerGroupLabelClassName,
  row: styles.emojiPickerRowClassName,
  item: styles.emojiPickerItemClassName,
  activeEmoji: styles.emojiPickerActiveEmojiClassName,
  skinTone: styles.emojiPickerSkinToneClassName,
  skinToneItem: styles.emojiPickerSkinToneItemClassName,
}

// A bound class (`[class]`) goes to the `class` input; Angular writes a static one itself.
const json = (value: unknown) => JSON.stringify(value).replaceAll('"', "'")

const template = `<div uiEmojiPicker [data]="${json(data)}" selectable [emojiVersion]="15" [virtualized]="false" [class]="'mt-7'">
  <input uiEmojiPickerSearch />
  <button uiEmojiPickerSearchClear></button>
  <div uiEmojiPickerCategories>
    @for (group of ${json(data.groups)}; track group.id) {
      <button uiEmojiPickerCategory [value]="group.id">{{ group.label.slice(0, 1) }}</button>
    }
  </div>
  <div uiEmojiPickerViewport>
    <div uiEmojiPickerEmpty>No emoji found</div>
    <div uiEmojiPickerList>
      <ng-template hamurEmojiPickerListContent let-list>
        @for (group of list.groups; track group.id) {
          <div uiEmojiPickerGroup [group]="group">
            <div uiEmojiPickerGroupLabel [group]="group">{{ group.label }}</div>
            @for (row of group.rows; track row.index) {
              <div uiEmojiPickerRow [row]="row">
                @for (cell of row.cells; track cell.key) {
                  <div uiEmojiPickerItem [cell]="cell">{{ cell.emoji }}</div>
                }
              </div>
            }
          </div>
        }
      </ng-template>
    </div>
  </div>
  <div uiEmojiPickerActiveEmoji></div>
  <div uiEmojiPickerSkinTone>
    @for (tone of ${json(tones)}; track tone) {
      <button uiEmojiPickerSkinToneItem [value]="tone"></button>
    }
  </div>
</div>`

async function act(action: () => void) {
  action()
  await flush()
}

describe('EmojiPicker', () => {
  it('renders the search, categories, grid, preview and skin tones with their classes', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectPicker(classNames)
  })

  it('marks the pressed emoji of a selectable picker as selected', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectSelection(act)
  })

  it('filters the grid by the search and brings it back with the clear button', async () => {
    await renderTemplate(parts, template)
    await flush()
    await expectSearch(classNames, act)
  })
})
