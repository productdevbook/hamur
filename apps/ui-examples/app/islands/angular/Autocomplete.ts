import { Component } from '@angular/core'
import { Autocomplete } from '@hamur/ui-angular/autocomplete'

@Component({
  selector: 'autocomplete-example',
  imports: [Autocomplete],
  template: `
    <ng-container hamurAutocompleteRoot [items]="tags">
      <label class="field">
        <span class="select-label">Search tags</span>
        <input hamurAutocompleteInput class="input" placeholder="e.g. feature" />
      </label>
      <ng-template hamurAutocompletePortal>
        <div hamurAutocompletePositioner class="select-positioner" [sideOffset]="6">
          <div hamurAutocompletePopup class="select-popup combobox-popup">
            <div hamurAutocompleteEmpty class="combobox-empty">No tags found.</div>
            <div hamurAutocompleteList class="select-list">
              <ng-template hamurAutocompleteCollection let-tag>
                <div hamurAutocompleteItem [value]="tag" class="select-item plain">{{ tag }}</div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  tags = ['feature', 'fix', 'bug', 'docs', 'internal', 'mobile', 'performance', 'release']
}
