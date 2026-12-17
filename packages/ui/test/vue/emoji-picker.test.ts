import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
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
} from '../../vue/emoji-picker'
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
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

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

async function act(action: () => void) {
  action()
  await nextTick()
}

const example = () =>
  h(
    EmojiPicker,
    { data, selectable: true, emojiVersion: 15, virtualized: false, class: 'mt-7' },
    () => [
      h(EmojiPickerSearch),
      h(EmojiPickerSearchClear),
      h(EmojiPickerCategories, null, () =>
        data.groups.map((group) =>
          h(EmojiPickerCategory, { key: group.id, value: group.id }, () => group.label.slice(0, 1)),
        ),
      ),
      h(EmojiPickerViewport, null, () => [
        h(EmojiPickerEmpty, null, () => 'No emoji found'),
        h(EmojiPickerList, null, {
          default: ({ groups }: { groups: any[] }) =>
            groups.map((group) =>
              h(EmojiPickerGroup, { key: group.id, group }, () => [
                h(EmojiPickerGroupLabel, { group }),
                ...group.rows.map((row: any) =>
                  h(EmojiPickerRow, { key: row.index, row }, () =>
                    row.cells.map((cell: any) => h(EmojiPickerItem, { key: cell.key, cell })),
                  ),
                ),
              ]),
            ),
        }),
      ]),
      h(EmojiPickerActiveEmoji),
      h(EmojiPickerSkinTone, null, () =>
        tones.map((tone) => h(EmojiPickerSkinToneItem, { key: tone, value: tone })),
      ),
    ],
  )

describe('EmojiPicker', () => {
  it('renders the search, categories, grid, preview and skin tones with their classes', async () => {
    await render(example)
    await expectPicker(classNames)
  })

  it('marks the pressed emoji of a selectable picker as selected', async () => {
    await render(example)
    await expectSelection(act)
  })

  it('filters the grid by the search and brings it back with the clear button', async () => {
    await render(example)
    await expectSearch(classNames, act)
  })
})
