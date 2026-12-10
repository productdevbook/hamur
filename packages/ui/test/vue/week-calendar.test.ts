import { h } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import * as styles from '../../styles/week-calendar.ts'
import { WeekCalendar } from '../../vue/week-calendar'
import {
  defaultValue,
  expectRowPressSelects,
  expectWeekCalendar,
  label,
  locale,
  today,
} from '../week-calendar-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const classNames = { root: cn(styles.weekCalendarClassName, 'mt-7') }

const example = () =>
  h(WeekCalendar, { class: 'mt-7', 'aria-label': label, locale, today, defaultValue })

describe('WeekCalendar', () => {
  it('renders the header, the Wk column and the rows with their classes, week 46 selected', async () => {
    await render(example)
    await expectWeekCalendar(classNames)
  })

  it('selects the week of a pressed row', async () => {
    await render(example)
    await expectRowPressSelects()
  })
})
