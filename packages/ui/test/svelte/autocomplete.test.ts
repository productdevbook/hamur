import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'
import {
  expectEnterFills,
  expectField,
  expectPopup,
  label,
  listLabel,
  tags,
  typeQuery,
} from '../autocomplete-fixture.ts'
import AutocompleteFixture from './fixtures/AutocompleteFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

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

const props = { label, listLabel, tags }

describe('Autocomplete', () => {
  it('renders the input in its group with the trigger, and no popup', async () => {
    await mount(AutocompleteFixture, props)
    expectField(classNames)
  })

  it('opens the popup at "f" with the matching tags, none highlighted, and shows the clear button', async () => {
    await mount(AutocompleteFixture, props)
    await typeQuery(interact)
    expectPopup(classNames)
  })

  it('fills the input with the highlighted tag on Enter', async () => {
    await mount(AutocompleteFixture, props)
    await typeQuery(interact)
    await expectEnterFills(interact)
  })
})
