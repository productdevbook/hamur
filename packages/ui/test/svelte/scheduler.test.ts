import { afterEach, describe, it } from 'vitest'
import * as styles from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../../svelte/button'
import {
  expectAgenda,
  expectGrabShowsPlaceholder,
  expectNextShowsTomorrow,
  expectScheduler,
  navigation,
  today,
} from '../scheduler-fixture.ts'
import SchedulerFixture from './fixtures/SchedulerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

const classNames = {
  root: cn(styles.schedulerClassName, 'mt-7'),
  heading: styles.schedulerHeadingClassName,
  prev: cn(buttonVariants(navigation), styles.schedulerNavigationButtonClassName),
  next: cn(buttonVariants(navigation), styles.schedulerNavigationButtonClassName),
  today: cn(buttonVariants(today), styles.schedulerNavigationButtonClassName),
  grid: styles.schedulerGridClassName,
  header: styles.schedulerGridHeaderClassName,
  body: styles.schedulerGridBodyClassName,
  row: styles.schedulerGridRowClassName,
  headerCell: styles.schedulerHeaderCellClassName,
  rowHeader: styles.schedulerRowHeaderClassName,
  slot: styles.schedulerSlotClassName,
  event: styles.schedulerEventClassName,
  move: styles.schedulerMoveHandleClassName,
  resize: styles.schedulerResizeHandleClassName,
  now: styles.schedulerNowIndicatorClassName,
  more: styles.schedulerMoreButtonClassName,
}

const iconClassNames = {
  navigation: styles.schedulerNavigationIconClassName,
  grip: styles.schedulerMoveHandleIconClassName,
}

const agendaClassNames = {
  agenda: styles.schedulerAgendaClassName,
  day: styles.schedulerAgendaDayClassName,
  heading: styles.schedulerAgendaHeadingClassName,
  empty: styles.schedulerEmptyClassName,
}

describe('Scheduler', () => {
  it("renders the Day view's parts with their classes, lucide's icons and names", async () => {
    await mount(SchedulerFixture, { view: 'day' })
    expectScheduler(classNames, iconClassNames)
  })

  it('shows the next day on a press of the NextButton', async () => {
    await mount(SchedulerFixture, { view: 'day' })
    await expectNextShowsTomorrow(interact)
  })

  it('draws the move Placeholder when Enter picks the Event up', async () => {
    await mount(SchedulerFixture, { view: 'day' })
    await expectGrabShowsPlaceholder(styles.schedulerPlaceholderClassName, interact)
  })

  it('renders the agenda of an empty range with its day groups and the Empty', async () => {
    await mount(SchedulerFixture, { view: 'agenda' })
    expectAgenda(agendaClassNames)
  })
})
