import { Component } from '@angular/core'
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
} from '@hamur/ui/angular/autocomplete/autocomplete'

const tags = [
  'accessibility',
  'animation',
  'bug',
  'documentation',
  'feature',
  'performance',
  'refactor',
  'security',
]

@Component({
  selector: 'ui-autocomplete-demo',
  imports: [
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
  ],
  template: `
    <ng-container uiAutocomplete [items]="tags">
      <div uiAutocompleteInputGroup class="w-72 max-w-full">
        <input uiAutocompleteInput aria-label="Tag" placeholder="Search tags" />
        <button uiAutocompleteClear></button>
        <button uiAutocompleteTrigger></button>
      </div>
      <ng-template uiAutocompletePortal>
        <div uiAutocompletePositioner>
          <div uiAutocompletePopup>
            <div uiAutocompleteEmpty>No tags found.</div>
            <div uiAutocompleteList aria-label="Tags">
              <ng-template uiAutocompleteCollection let-tag>
                <div uiAutocompleteItem [value]="tag">{{ tag }}</div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  readonly tags = tags
}
