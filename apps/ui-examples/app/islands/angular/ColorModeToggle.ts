import { Component } from '@angular/core'
import { Toggle } from '@hamur/ui-angular/toggle'
import { createColorMode, useColorMode } from '@hamur/ui-angular/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-toggle', darkClass: null })

@Component({
  selector: 'color-mode-toggle-example',
  imports: [Toggle],
  template: `
    <div class="stack">
      <div class="row">
        <button
          hamurToggle
          class="toggle"
          [pressed]="color.mode() === 'dark'"
          [disabled]="color.forced()"
          (pressedChange)="color.setPreference($event.pressed ? 'dark' : 'light')"
        >
          Dark mode
        </button>
      </div>
      <p class="color-mode-card" [attr.data-mode]="color.mode()">
        {{ color.mode() ? 'Showing ' + color.mode() + ' mode' : 'Waiting for the system setting' }}
      </p>
    </div>
  `,
})
export default class Example {
  readonly color = useColorMode(colorMode)
}
