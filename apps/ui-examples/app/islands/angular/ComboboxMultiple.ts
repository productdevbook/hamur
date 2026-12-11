import { Component, signal } from '@angular/core'
import { Combobox } from '@hamur/ui-angular/combobox'

interface ProgrammingLanguage {
  id: string
  value: string
}

// Angular's `Combobox.Value` renders text only, so the chips read the value the root reports.
@Component({
  selector: 'combobox-multiple-example',
  imports: [Combobox],
  template: `
    <ng-container
      hamurComboboxRoot
      [items]="langs"
      multiple
      [value]="value()"
      (valueChange)="value.set($event.value)"
    >
      <div class="field">
        <label class="select-label" for="combobox-languages">Programming languages</label>
        <div hamurComboboxInputGroup class="combobox combobox-chips-group">
          <div
            hamurComboboxChips
            class="combobox-chips"
            [attr.aria-label]="value().length > 0 ? 'Selected languages' : null"
          >
            @for (language of value(); track language.id) {
              <div
                hamurComboboxChip
                class="combobox-chip"
                [attr.aria-label]="language.value"
                aria-description="Press Backspace or Delete to remove"
              >
                {{ language.value }}
                <button
                  hamurComboboxChipRemove
                  class="combobox-chip-remove"
                  [attr.aria-label]="'Remove ' + language.value"
                >
                  ×
                </button>
              </div>
            }
            <input
              hamurComboboxInput
              id="combobox-languages"
              class="combobox-input"
              [placeholder]="value().length > 0 ? '' : 'e.g. TypeScript'"
              [attr.aria-description]="
                value().length > 0
                  ? value().length +
                    ' selected. From the start of the input, press Left Arrow to focus the selected items'
                  : null
              "
            />
          </div>
        </div>
      </div>
      <ng-template hamurComboboxPortal>
        <div hamurComboboxPositioner class="select-positioner" [sideOffset]="6">
          <div hamurComboboxPopup class="select-popup combobox-popup">
            <div hamurComboboxEmpty class="combobox-empty">No languages found.</div>
            <div hamurComboboxList class="select-list">
              <ng-template hamurComboboxCollection let-language>
                <div hamurComboboxItem [value]="language" class="select-item">
                  <span hamurComboboxItemIndicator class="select-item-indicator">✓</span>
                  <span class="select-item-text">{{ language.value }}</span>
                </div>
              </ng-template>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  langs: ProgrammingLanguage[] = [
    { id: 'js', value: 'JavaScript' },
    { id: 'ts', value: 'TypeScript' },
    { id: 'py', value: 'Python' },
    { id: 'java', value: 'Java' },
    { id: 'cpp', value: 'C++' },
    { id: 'cs', value: 'C#' },
    { id: 'php', value: 'PHP' },
    { id: 'ruby', value: 'Ruby' },
    { id: 'go', value: 'Go' },
    { id: 'rust', value: 'Rust' },
    { id: 'swift', value: 'Swift' },
  ]
  value = signal<ProgrammingLanguage[]>([])
}
