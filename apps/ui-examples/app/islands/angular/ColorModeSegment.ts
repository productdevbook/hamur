import { Component } from '@angular/core'
import { SegmentGroup } from '@hamur/ui-angular/segment-group'
import {
  createColorMode,
  useColorMode,
  type ColorModePreference,
} from '@hamur/ui-angular/color-mode'

const colorMode = createColorMode({ storageKey: 'color-mode-segment', darkClass: null })

@Component({
  selector: 'color-mode-segment-example',
  imports: [SegmentGroup],
  template: `
    <div class="stack">
      <div
        hamurSegmentGroupRoot
        class="segment-group"
        aria-label="Color mode"
        [value]="color.mode() ? color.preference() : null"
        [disabled]="color.forced()"
        (valueChange)="color.setPreference($event.value)"
      >
        <span hamurSegmentGroupIndicator class="segment-group-indicator"></span>
        @for (choice of choices; track choice.value) {
          <span hamurSegmentGroupItem class="segment-group-item" [value]="choice.value">
            {{ choice.label }}
          </span>
        }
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
