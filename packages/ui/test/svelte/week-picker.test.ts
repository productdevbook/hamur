import { afterEach, describe, it } from 'vitest'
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
import WeekPickerFixture from './fixtures/WeekPickerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  trigger: cn(buttonVariants({ variant: 'outline' }), styles.weekPickerTriggerClassName, 'mt-7'),
}

const props = { label, locale, today, defaultValue }

describe('WeekPicker', () => {
  it('renders the Trigger with lucide CalendarDays and the Value of week 46', async () => {
    await mount(WeekPickerFixture, props)
    await expectWeekPickerTrigger(classNames)
  })

  it('shows the placeholder with no value', async () => {
    await mount(WeekPickerFixture, { ...props, defaultValue: null })
    expectPlaceholder()
  })

  it('opens the popup with the week calendar and chooses a pressed week', async () => {
    await mount(WeekPickerFixture, props)
    await expectOpensAndChooses(interact)
  })

  it('closes from Close', async () => {
    await mount(WeekPickerFixture, props)
    await expectCloseCloses(interact)
  })
})
