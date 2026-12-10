import { afterEach, describe, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import * as styles from '../../styles/week-calendar.ts'
import {
  defaultValue,
  expectRowPressSelects,
  expectWeekCalendar,
  label,
  locale,
  today,
} from '../week-calendar-fixture.ts'
import WeekCalendarFixture from './fixtures/WeekCalendarFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = { root: cn(styles.weekCalendarClassName, 'mt-7') }

const props = { label, locale, today, defaultValue }

describe('WeekCalendar', () => {
  it('renders the header, the Wk column and the rows with their classes, week 46 selected', async () => {
    await mount(WeekCalendarFixture, props)
    await expectWeekCalendar(classNames)
  })

  it('selects the week of a pressed row', async () => {
    await mount(WeekCalendarFixture, props)
    await expectRowPressSelects(interact)
  })
})
