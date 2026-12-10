import { Component, signal } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'

@Component({
  selector: 'menu-radio-items-example',
  imports: [Menu],
  template: `
    <ng-container hamurMenuRoot>
      <button hamurMenuTrigger class="button">
        Sort
        <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M12 6H4l4 4.5z" />
        </svg>
      </button>
      <ng-template hamurMenuPortal>
        <div hamurMenuPositioner [sideOffset]="8" align="start">
          <div hamurMenuPopup class="menu">
            <div hamurMenuRadioGroup [value]="value()" (valueChange)="value.set($event.value)">
              @for (option of options; track option.value) {
                <div hamurMenuRadioItem class="menu-choice" [value]="option.value">
                  <span hamurMenuRadioItemIndicator class="menu-choice-indicator">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                    >
                      <path d="m2.5 8.5 4 4 7-9" />
                    </svg>
                  </span>
                  <span class="menu-choice-text">{{ option.label }}</span>
                </div>
              }
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  value = signal('date')
  options = [
    { value: 'date', label: 'Date' },
    { value: 'name', label: 'Name' },
    { value: 'type', label: 'Type' },
  ]
}
