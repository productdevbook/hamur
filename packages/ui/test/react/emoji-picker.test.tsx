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
} from '../../react/emoji-picker.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function Example() {
  return (
    <EmojiPicker data={data} selectable emojiVersion={15} virtualized={false} className="mt-7">
      <EmojiPickerSearch />
      <EmojiPickerSearchClear />
      <EmojiPickerCategories>
        {data.groups.map((group) => (
          <EmojiPickerCategory key={group.id} value={group.id}>
            {group.label.slice(0, 1)}
          </EmojiPickerCategory>
        ))}
      </EmojiPickerCategories>
      <EmojiPickerViewport>
        <EmojiPickerEmpty>No emoji found</EmojiPickerEmpty>
        <EmojiPickerList>
          {({ groups }) =>
            groups.map((group) => (
              <EmojiPickerGroup key={group.id} group={group}>
                <EmojiPickerGroupLabel group={group} />
                {group.rows.map((row) => (
                  <EmojiPickerRow key={row.index} row={row}>
                    {row.cells.map((cell) => (
                      <EmojiPickerItem key={cell.key} cell={cell} />
                    ))}
                  </EmojiPickerRow>
                ))}
              </EmojiPickerGroup>
            ))
          }
        </EmojiPickerList>
      </EmojiPickerViewport>
      <EmojiPickerActiveEmoji />
      <EmojiPickerSkinTone>
        {tones.map((tone) => (
          <EmojiPickerSkinToneItem key={tone} value={tone} />
        ))}
      </EmojiPickerSkinTone>
    </EmojiPicker>
  )
}

describe('EmojiPicker', () => {
  it('renders the search, categories, grid, preview and skin tones with their classes', async () => {
    await render(<Example />)
    await expectPicker(classNames)
  })

  it('marks the pressed emoji of a selectable picker as selected', async () => {
    await render(<Example />)
    await expectSelection(interact)
  })

  it('filters the grid by the search and brings it back with the clear button', async () => {
    await render(<Example />)
    await expectSearch(classNames, interact)
  })
})
