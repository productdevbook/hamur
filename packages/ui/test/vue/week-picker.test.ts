import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import { cn } from '../../styles/utils.ts'
import * as styles from '../../styles/week-picker.ts'
import {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
} from '../../vue/week-picker'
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
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = {
  trigger: cn(buttonVariants({ variant: 'outline' }), styles.weekPickerTriggerClassName, 'mt-7'),
}

const example =
  (value: string | null = defaultValue) =>
  () =>
    h(WeekPicker, { locale, today, defaultValue: value }, () => [
      h(WeekPickerTrigger, { 'aria-label': label, class: 'mt-7' }),
      h(WeekPickerPortal, null, () =>
        h(WeekPickerPositioner, null, () =>
          h(WeekPickerPopup, null, () => [
            h(WeekPickerCalendar),
            h(WeekPickerClose, null, () => 'Close'),
          ]),
        ),
      ),
    ])

describe('WeekPicker', () => {
  it('renders the Trigger with lucide CalendarDays and the Value of week 46', async () => {
    await render(example())
    await expectWeekPickerTrigger(classNames)
  })

  it('shows the placeholder with no value', async () => {
    await render(example(null))
    expectPlaceholder()
  })

  it('opens the popup with the week calendar and chooses a pressed week', async () => {
    await render(example())
    await expectOpensAndChooses()
  })

  it('closes from Close', async () => {
    await render(example())
    await expectCloseCloses()
  })
})
