import '@angular/compiler'
import { Component } from '@angular/core'
import type { Type } from '@angular/core'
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
} from '../../angular/autocomplete/autocomplete.ts'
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
import { renderTemplate } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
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
]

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
  await flush()
}

const template = `<ng-container uiAutocomplete [items]="${JSON.stringify(tags).replaceAll('"', "'")}">
  <div uiAutocompleteInputGroup>
    <input uiAutocompleteInput aria-label="${label}" />
    <button uiAutocompleteClear></button>
    <button uiAutocompleteTrigger></button>
  </div>
  <ng-template uiAutocompletePortal>
    <div uiAutocompletePositioner>
      <div uiAutocompletePopup>
        <div uiAutocompleteEmpty>No tags found.</div>
        <div uiAutocompleteList aria-label="${listLabel}">
          <ng-template uiAutocompleteCollection let-tag>
            <div uiAutocompleteItem [value]="tag">{{ tag }}</div>
          </ng-template>
        </div>
      </div>
    </div>
  </ng-template>
</ng-container>`

async function mount() {
  await renderTemplate(parts, template)
  await flush()
}

describe('Autocomplete', () => {
  it('renders the input in its group with the trigger, and no popup', async () => {
    await mount()
    expectField(classNames)
  })

  it('opens the popup at "f" with the matching tags, none highlighted, and shows the clear button', async () => {
    await mount()
    await typeQuery(act)
    expectPopup(classNames)
  })

  it('fills the input with the highlighted tag on Enter', async () => {
    await mount()
    await typeQuery(act)
    await expectEnterFills(act)
  })
})
