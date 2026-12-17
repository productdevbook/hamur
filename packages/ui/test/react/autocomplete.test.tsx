import { afterEach, describe, it } from 'vitest'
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
} from '../../react/autocomplete.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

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

function Example() {
  return (
    <Autocomplete items={tags}>
      <AutocompleteInputGroup>
        <AutocompleteInput aria-label={label} />
        <AutocompleteClear />
        <AutocompleteTrigger />
      </AutocompleteInputGroup>
      <AutocompletePortal>
        <AutocompletePositioner>
          <AutocompletePopup>
            <AutocompleteEmpty>No tags found.</AutocompleteEmpty>
            <AutocompleteList aria-label={listLabel}>
              <AutocompleteCollection>
                {(tag: string) => (
                  <AutocompleteItem key={tag} value={tag}>
                    {tag}
                  </AutocompleteItem>
                )}
              </AutocompleteCollection>
            </AutocompleteList>
          </AutocompletePopup>
        </AutocompletePositioner>
      </AutocompletePortal>
    </Autocomplete>
  )
}

describe('Autocomplete', () => {
  it('renders the input in its group with the trigger, and no popup', async () => {
    await render(<Example />)
    expectField(classNames)
  })

  it('opens the popup at "f" with the matching tags, none highlighted, and shows the clear button', async () => {
    await render(<Example />)
    await typeQuery(interact)
    expectPopup(classNames)
  })

  it('fills the input with the highlighted tag on Enter', async () => {
    await render(<Example />)
    await typeQuery(interact)
    await expectEnterFills(interact)
  })
})
