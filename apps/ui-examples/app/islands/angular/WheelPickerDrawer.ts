import { Component, signal } from '@angular/core'
import { Drawer } from '@hamur/ui-angular/drawer'
import { WheelPicker } from '@hamur/ui-angular/wheel-picker'

const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0'))

@Component({
  selector: 'wheel-picker-drawer-example',
  imports: [Drawer, WheelPicker],
  template: `
    <ng-container hamurDrawerRoot>
      <button hamurDrawerTrigger class="button">Alarm at {{ hour() }}:{{ minute() }}</button>
      <ng-template hamurDrawerPortal>
        <div hamurDrawerBackdrop class="wheel-picker-backdrop"></div>
        <div hamurDrawerViewport class="wheel-picker-viewport">
          <div hamurDrawerPopup class="wheel-picker-popup">
            <div class="wheel-picker-handle"></div>
            <div hamurDrawerContent class="wheel-picker-sheet">
              <h2 hamurDrawerTitle class="wheel-picker-title">Alarm time</h2>
              <div hamurWheelPickerRoot class="wheel-picker" aria-label="Alarm time">
                <div class="wheel-picker-labels">
                  <div hamurWheelPickerColumnLabel class="wheel-picker-label">Hour</div>
                  <div hamurWheelPickerColumnLabel class="wheel-picker-label">Minute</div>
                </div>
                <div class="wheel-picker-columns">
                  <div hamurWheelPickerIndicator class="wheel-picker-indicator"></div>
                  <div
                    hamurWheelPickerColumn
                    class="wheel-picker-column"
                    [items]="hours"
                    [value]="hour()"
                    (valueChange)="hour.set($event.value)"
                  >
                    @for (item of hours; track item) {
                      <div hamurWheelPickerItem class="wheel-picker-item" [value]="item">
                        {{ item }}
                      </div>
                    }
                  </div>
                  <div
                    hamurWheelPickerColumn
                    class="wheel-picker-column"
                    [items]="minutes"
                    [value]="minute()"
                    (valueChange)="minute.set($event.value)"
                  >
                    @for (item of minutes; track item) {
                      <div hamurWheelPickerItem class="wheel-picker-item" [value]="item">
                        {{ item }}
                      </div>
                    }
                  </div>
                </div>
              </div>
              <div class="wheel-picker-actions">
                <button hamurDrawerClose class="button">Done</button>
              </div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  hours = HOURS
  minutes = MINUTES
  hour = signal('09')
  minute = signal('30')
}
