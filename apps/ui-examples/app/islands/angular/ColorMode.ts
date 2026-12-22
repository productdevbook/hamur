import { Component } from '@angular/core'
import { Menu } from '@hamur/ui-angular/menu'
import {
  createColorMode,
  useColorMode,
  type ColorModePreference,
} from '@hamur/ui-angular/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-menu', darkClass: null })

@Component({
  selector: 'color-mode-example',
  imports: [Menu],
  template: `
    <div class="stack">
      <div>
        <ng-container hamurMenuRoot>
          <button hamurMenuTrigger class="button" [disabled]="color.forced()">
            Color mode
            <svg class="caret" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M12 6H4l4 4.5z" />
            </svg>
          </button>
          <ng-template hamurMenuPortal>
            <div hamurMenuPositioner [sideOffset]="8" align="start">
              <div hamurMenuPopup class="menu">
                <div
                  hamurMenuRadioGroup
                  [value]="color.preference()"
                  (valueChange)="color.setPreference($event.value)"
                >
                  @for (choice of choices; track choice.value) {
                    <div
                      hamurMenuRadioItem
                      class="menu-choice"
                      [value]="choice.value"
                      [closeOnClick]="true"
                    >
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
                      <span class="menu-choice-text">{{ choice.label }}</span>
                    </div>
                  }
                </div>
              </div>
            </div>
          </ng-template>
        </ng-container>
      </div>
      <p class="color-mode-card" [attr.data-mode]="color.mode()">
        {{ color.mode() ? 'Showing ' + color.mode() + ' mode' : 'Waiting for the system setting' }}
      </p>
    </div>
  `,
})
export default class Example {
  readonly color = useColorMode(colorMode)
  readonly choices: { value: ColorModePreference; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ]
}
