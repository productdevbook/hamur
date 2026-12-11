import { Component, signal } from '@angular/core'
import type { TimeString } from '@hamur/ui-core'
import { Field } from '@hamur/ui-angular/field'
import { Listbox } from '@hamur/ui-angular/listbox'
import { Popover } from '@hamur/ui-angular/popover'
import { TimeField } from '@hamur/ui-angular/time-field'

const pad = (number: number) => String(number).padStart(2, '0')

@Component({
  selector: 'time-picker-example',
  imports: [Field, Listbox, Popover, TimeField],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Start time</label>
      <ng-container hamurPopoverRoot [open]="open()" (openChange)="open.set($event.open)">
        <div
          hamurTimeFieldRoot
          class="date-field date-picker-control"
          locale="en-US"
          today="2026-11-07"
          [hourCycle]="12"
          [value]="value()"
          (valueChange)="value.set($event.value)"
        >
          <div hamurTimeFieldInput class="date-field-input"></div>
          <button hamurPopoverTrigger class="date-picker-trigger" aria-label="Choose a time">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
            </svg>
          </button>
        </div>
        <ng-template hamurPopoverPortal>
          <div hamurPopoverPositioner [sideOffset]="8">
            <div hamurPopoverPopup class="popover time-picker-popup" aria-label="Choose a time">
              <div
                hamurListboxRoot
                class="listbox time-picker-list"
                aria-label="Times"
                [value]="value()"
                (valueChange)="pick($event.value)"
                (keydown.enter)="open.set(false)"
              >
                @for (time of times; track time.value) {
                  <div
                    hamurListboxItem
                    [value]="time.value"
                    class="listbox-item"
                    (click)="open.set(false)"
                  >
                    <span hamurListboxItemIndicator class="listbox-item-indicator">✓</span>
                    <div hamurListboxItemText class="listbox-item-text">{{ time.label }}</div>
                  </div>
                }
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <p class="muted">Value: {{ value() ?? 'none' }}</p>
    </div>
  `,
})
export default class Example {
  times = Array.from({ length: 96 }, (_, index) => {
    const hour = Math.floor(index / 4)
    const minute = (index % 4) * 15
    return {
      value: `${pad(hour)}:${pad(minute)}` as TimeString,
      label: `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'AM' : 'PM'}`,
    }
  })
  value = signal<TimeString | null>('09:30')
  open = signal(false)

  pick(next: TimeString) {
    this.value.set(next)
    this.open.set(false)
  }
}
