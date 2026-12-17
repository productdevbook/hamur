import { afterEach, describe, it } from 'vitest'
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
import EmojiPickerFixture from './fixtures/EmojiPickerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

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

describe('EmojiPicker', () => {
  it('renders the search, categories, grid, preview and skin tones with their classes', async () => {
    await mount(EmojiPickerFixture, { data, tones })
    await expectPicker(classNames)
  })

  it('marks the pressed emoji of a selectable picker as selected', async () => {
    await mount(EmojiPickerFixture, { data, tones })
    await expectSelection(interact)
  })

  it('filters the grid by the search and brings it back with the clear button', async () => {
    await mount(EmojiPickerFixture, { data, tones })
    await expectSearch(classNames, interact)
  })
})
