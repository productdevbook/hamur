import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, it } from 'vitest'
import { WeekCalendar } from '../../angular/week-calendar/week-calendar.ts'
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
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const classNames = { root: cn(styles.weekCalendarClassName, 'mt-7') }

@Component({
  imports: [WeekCalendar],
  template: `
    <div
      uiWeekCalendar
      [attr.aria-label]="label"
      [locale]="locale"
      [today]="today"
      [defaultValue]="defaultValue"
      [class]="'mt-7'"
    ></div>
  `,
})
class Example {
  readonly label = label
  readonly locale = locale
  readonly today = today
  readonly defaultValue = defaultValue
}

async function act(action: () => void) {
  action()
  await flush()
}

describe('WeekCalendar', () => {
  it('renders the header, the Wk column and the rows with their classes, week 46 selected', async () => {
    await render(Example)
    await flush()
    await expectWeekCalendar(classNames)
  })

  it('selects the week of a pressed row', async () => {
    await render(Example)
    await flush()
    await expectRowPressSelects(act)
  })
})
