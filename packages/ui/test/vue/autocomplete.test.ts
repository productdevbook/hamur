import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'
import {
  Autocomplete,
  AutocompleteClear,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompletePortal,
  AutocompletePositioner,
  AutocompleteTrigger,
} from '../../vue/autocomplete'
import {
  expectEnterFills,
  expectField,
  expectPopup,
  label,
  listLabel,
  tags,
  typeQuery,
} from '../autocomplete-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const ghostIcon = buttonVariants({ variant: 'ghost', size: 'icon-xs' })

const classNames = {
  inputGroup: cn(styles.autocompleteInputGroupClassName),
  input: cn(styles.autocompleteInputClassName),
  trigger: cn(ghostIcon, styles.autocompleteTriggerClassName),
  clear: cn(ghostIcon, styles.autocompleteClearClassName),
  positioner: cn(styles.autocompletePositionerClassName),
  popup: cn(styles.autocompletePopupClassName),
  list: cn(styles.autocompleteListClassName),
  item: cn(styles.autocompleteItemClassName),
  empty: cn(styles.autocompleteEmptyClassName),
}

async function act(action: () => void) {
  action()
  await nextTick()
}

const example = () =>
  h(Autocomplete, { items: tags }, () => [
    h(AutocompleteInputGroup, null, () => [
      h(AutocompleteInput, { 'aria-label': label }),
      h(AutocompleteClear),
      h(AutocompleteTrigger),
    ]),
    h(AutocompletePortal, null, () =>
      h(AutocompletePositioner, null, () =>
        h(AutocompletePopup, null, () => [
          h(AutocompleteEmpty, null, () => 'No tags found.'),
          h(AutocompleteList, { 'aria-label': listLabel }, () =>
            h(AutocompleteCollection, null, {
              default: (tag: string) => h(AutocompleteItem, { key: tag, value: tag }, () => tag),
            }),
          ),
        ]),
      ),
    ),
  ])

describe('Autocomplete', () => {
  it('renders the input in its group with the trigger, and no popup', async () => {
    await render(example)
    expectField(classNames)
  })

  it('opens the popup at "f" with the matching tags, none highlighted, and shows the clear button', async () => {
    await render(example)
    await typeQuery(act)
    expectPopup(classNames)
  })

  it('fills the input with the highlighted tag on Enter', async () => {
    await render(example)
    await typeQuery(act)
    await expectEnterFills(act)
  })
})
