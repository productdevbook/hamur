import { afterEach, describe, it } from 'vitest'
import {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
} from '../../solid/week-picker.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = {
  trigger: cn(buttonVariants({ variant: 'outline' }), styles.weekPickerTriggerClassName, 'mt-7'),
}

function Example({ value = defaultValue }: { value?: string | null }) {
  return (
    <WeekPicker locale={locale} today={today} defaultValue={value as typeof defaultValue}>
      <WeekPickerTrigger aria-label={label} class="mt-7" />
      <WeekPickerPortal>
        <WeekPickerPositioner>
          <WeekPickerPopup>
            <WeekPickerCalendar />
            <WeekPickerClose>Close</WeekPickerClose>
          </WeekPickerPopup>
        </WeekPickerPositioner>
      </WeekPickerPortal>
    </WeekPicker>
  )
}

describe('WeekPicker', () => {
  it('renders the Trigger with lucide CalendarDays and the Value of week 46', async () => {
    await render(() => <Example />)
    await expectWeekPickerTrigger(classNames)
  })

  it('shows the placeholder with no value', async () => {
    await render(() => <Example value={null} />)
    expectPlaceholder()
  })

  it('opens the popup with the week calendar and chooses a pressed week', async () => {
    await render(() => <Example />)
    await expectOpensAndChooses(interact)
  })

  it('closes from Close', async () => {
    await render(() => <Example />)
    await expectCloseCloses(interact)
  })
})
