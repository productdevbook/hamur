import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
} from '../../angular/week-picker/week-picker.ts'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import * as styles from '../../styles/week-picker.ts'
import {
  defaultValue,
  expectCloseCloses,
  expectOpensAndChooses,
  expectPlaceholder,
  expectWeekPickerTrigger,
  label,
  locale,
  today,
} from '../week-picker-fixture.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const classNames = {
  trigger: cn(buttonVariants({ variant: 'outline' }), styles.weekPickerTriggerClassName, 'mt-7'),
}

const template = `
  <ng-container uiWeekPicker [locale]="locale" [today]="today" [defaultValue]="value">
    <button uiWeekPickerTrigger [attr.aria-label]="label" [class]="'mt-7'"></button>
    <ng-template uiWeekPickerPortal>
      <div uiWeekPickerPositioner>
        <div uiWeekPickerPopup>
          <div uiWeekPickerCalendar></div>
          <button uiWeekPickerClose>Close</button>
        </div>
      </div>
    </ng-template>
  </ng-container>
`

const parts = [
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
]

@Component({ imports: parts, template })
class Example {
  readonly label = label
  readonly locale = locale
  readonly today = today
  readonly value: typeof defaultValue | null = defaultValue
}

@Component({ imports: parts, template })
class Empty {
  readonly label = label
  readonly locale = locale
  readonly today = today
  readonly value: typeof defaultValue | null = null
}

async function act(action: () => void) {
  action()
  await flush()
}

describe('WeekPicker', () => {
  it('renders the Trigger with lucide CalendarDays and the Value of week 46', async () => {
    await render(Example)
    await flush()
    await expectWeekPickerTrigger(classNames)
  })

  it('shows the placeholder with no value', async () => {
    await render(Empty)
    await flush()
    expectPlaceholder()
  })

  it('opens the popup with the week calendar and chooses a pressed week', async () => {
    await render(Example)
    await flush()
    await expectOpensAndChooses(act)
  })

  it('closes from Close', async () => {
    await render(Example)
    await flush()
    await expectCloseCloses(act)
  })
})
