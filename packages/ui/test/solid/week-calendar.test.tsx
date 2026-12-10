import { afterEach, describe, it } from 'vitest'
import { WeekCalendar } from '../../solid/week-calendar.tsx'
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
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const classNames = { root: cn(styles.weekCalendarClassName, 'mt-7') }

function Example() {
  return (
    <WeekCalendar
      class="mt-7"
      aria-label={label}
      locale={locale}
      today={today}
      defaultValue={defaultValue}
    />
  )
}

describe('WeekCalendar', () => {
  it('renders the header, the Wk column and the rows with their classes, week 46 selected', async () => {
    await render(() => <Example />)
    await expectWeekCalendar(classNames)
  })

  it('selects the week of a pressed row', async () => {
    await render(() => <Example />)
    await expectRowPressSelects(interact)
  })
})
