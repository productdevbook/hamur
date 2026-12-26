import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createInstance } from '../../../../packages/ui-core/src/primitive/index'
import { timerPrimitive } from '../../../../packages/ui-dom/src/timer'
import { createTestHost } from '../../../../packages/ui-core/test/primitive/host'
import { createRenderer, isJSDOM, mockRuntimeLocale, waitSingleFrame } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import {
  Actions,
  Add,
  Basic,
  Clock,
  Coarse,
  Controlled,
  DAY,
  DURATION,
  Disabled,
  Every,
  Fast,
  HOUR,
  Hours,
  MINUTE,
  Milestones,
  Overtime,
  SECOND,
  SegmentsFixture,
  Separate,
  Silent,
  Stopwatch,
  StopwatchLimit,
  T0,
  Target,
  Timer,
  Two,
  actionTrigger,
  announced,
  byTestId,
  digital,
  digits,
  drawn,
  drawnSpan,
  firePageShow,
  fireWindowFocus,
  label,
  longForm,
  moveWallClock,
  nextTimer,
  perform,
  ported,
  press,
  reasons,
  region,
  root,
  segment,
  segmentLabel,
  setPageHidden,
  settle,
  spoken,
  spokenSpan,
  status,
  statusAttributes,
  tick,
  timeSeparator,
  trigger,
  unitWord,
  useTimerClock,
  valuePart,
  values,
  watchRegion,
} from './fixtures'
import type { ActionsRef, TimerAction, TimerStatus, TimerValue } from './fixtures'

/**
 * The behavior tests of Timer. Upstream has no timer, countdown or stopwatch, so this file is the
 * spec (decision 59, `docs/design/log/timer.md`: the 73 rows, the API and the neutral suite plan,
 * on top of `timer-research.md`): it is written once in the neutral form and runs on every adapter
 * that has the port and on the React mirror; an adapter without it skips the file (`ported`).
 *
 * Time is faked (`useTimerClock`: the timeouts, the frames and `Date`, from `T0`), so a test
 * reads the shown time at an exact instant; `moveWallClock` moves the wall clock alone, as a user
 * setting the system time does. Presses are script clicks: user-event waits on timers. Expected
 * texts are derived with the component's `Intl` options in the runtime's locale (`digital`,
 * `longForm`), never written out. The blocks marked Chromium (`skipIf(isJSDOM)`) need what jsdom
 * lacks: the focus fixup of a rendering update, and real time and frames.
 */

const FIVE_MINUTES = digital({ minutes: 5, seconds: 0 })

const stateClass = (state: any) =>
  `status-${state.status} mode-${state.mode} overtime-${state.overtime} ` +
  `disabled-${state.disabled} pending-${state.pending}`

/** Puts a fresh duration countdown into `status` with `actionsRef`. */
async function reach(actionsRef: ActionsRef, target: TimerStatus) {
  if (target === 'idle') {
    return
  }
  await perform(() => actionsRef.current!.start())
  await tick(SECOND)
  if (target === 'paused') {
    await perform(() => actionsRef.current!.pause())
  }
  if (target === 'completed') {
    await tick(DURATION)
  }
}

/** Puts a `target` countdown (one minute ahead) into `status` with `actionsRef`. */
async function reachTarget(actionsRef: ActionsRef, target: TimerStatus) {
  if (target === 'paused') {
    await perform(() => actionsRef.current!.pause())
  }
  if (target === 'completed') {
    await tick(MINUTE)
  }
}

interface AvailabilityRow {
  status: TimerStatus
  action: TimerAction
  /** The status the action leads to, or `null` when it does not apply. */
  after: TimerStatus | null
}

/** The availability table of the API section, for a `duration` countdown. */
const AVAILABILITY: AvailabilityRow[] = [
  { status: 'idle', action: 'toggle', after: 'running' },
  { status: 'idle', action: 'start', after: 'running' },
  { status: 'idle', action: 'pause', after: null },
  { status: 'idle', action: 'resume', after: null },
  { status: 'idle', action: 'reset', after: null },
  { status: 'idle', action: 'restart', after: 'running' },
  { status: 'idle', action: 'add', after: null },
  { status: 'running', action: 'toggle', after: 'paused' },
  { status: 'running', action: 'start', after: null },
  { status: 'running', action: 'pause', after: 'paused' },
  { status: 'running', action: 'resume', after: null },
  { status: 'running', action: 'reset', after: 'idle' },
  { status: 'running', action: 'restart', after: 'running' },
  { status: 'running', action: 'add', after: 'running' },
  { status: 'paused', action: 'toggle', after: 'running' },
  { status: 'paused', action: 'start', after: null },
  { status: 'paused', action: 'pause', after: null },
  { status: 'paused', action: 'resume', after: 'running' },
  { status: 'paused', action: 'reset', after: 'idle' },
  { status: 'paused', action: 'restart', after: 'running' },
  { status: 'paused', action: 'add', after: 'paused' },
  { status: 'completed', action: 'toggle', after: 'running' },
  { status: 'completed', action: 'start', after: null },
  { status: 'completed', action: 'pause', after: null },
  { status: 'completed', action: 'resume', after: null },
  { status: 'completed', action: 'reset', after: 'idle' },
  { status: 'completed', action: 'restart', after: 'running' },
  { status: 'completed', action: 'add', after: null },
]

/** The table's "with `target`" column. */
const TARGET_AVAILABILITY: AvailabilityRow[] = [
  { status: 'running', action: 'toggle', after: 'paused' },
  { status: 'paused', action: 'toggle', after: 'running' },
  { status: 'completed', action: 'toggle', after: null },
  { status: 'running', action: 'pause', after: 'paused' },
  { status: 'paused', action: 'pause', after: null },
  { status: 'running', action: 'resume', after: null },
  { status: 'paused', action: 'resume', after: 'running' },
  ...(['running', 'paused', 'completed'] as const).flatMap((targetStatus) =>
    (['start', 'reset', 'restart', 'add'] as const).map((action) => ({
      status: targetStatus,
      action,
      after: null,
    })),
  ),
]

const applies = (rows: AvailabilityRow[]) => rows.filter((row) => row.after !== null)
const doesNotApply = (rows: AvailabilityRow[]) => rows.filter((row) => row.after === null)

function ThrowingDurationFormat() {
  throw new Error('Intl.DurationFormat must not be read')
}

function callAction(actionsRef: ActionsRef, action: TimerAction) {
  if (action === 'add') {
    actionsRef.current!.add(MINUTE)
  } else {
    actionsRef.current![action]()
  }
}

describe.skipIf(!ported)('<Timer />', () => {
  const { render, renderToString } = createRenderer()

  afterEach(async () => {
    await setPageHidden(null)
  })

  describe('markup', () => {
    useTimerClock()

    it('renders the Root as a div with no role and no ARIA', async () => {
      await render(<Basic />)

      expect(root().tagName).toBe('DIV')
      expect(root()).not.toHaveAttribute('role')
      expect(
        root()
          .getAttributeNames()
          .filter((name) => name.startsWith('aria-')),
      ).toEqual([])
    })

    it('renders the Value as a time with role="timer", aria-live="off", aria-atomic="true" and a datetime of PT5M', async () => {
      await render(<Basic />)

      expect(valuePart().tagName).toBe('TIME')
      expect(valuePart()).toHaveAttribute('role', 'timer')
      expect(valuePart()).toHaveAttribute('aria-live', 'off')
      expect(valuePart()).toHaveAttribute('aria-atomic', 'true')
      expect(valuePart()).toHaveAttribute('datetime', 'PT5M')
      expect(valuePart()).not.toHaveAttribute('aria-valuenow')
    })

    it('names the Value "Time left to answer" through the Label, a span', async () => {
      await render(<Basic />)

      expect(label().tagName).toBe('SPAN')
      expect(label().id).not.toBe('')
      expect(valuePart()).toHaveAttribute('aria-labelledby', label().id)
      expect(screen.getByRole('timer', { name: 'Time left to answer' })).toBe(valuePart())
    })

    it('holds the long form "5 minutes" in a visually hidden span and the drawn "5:00" in an aria-hidden span', async () => {
      await render(<Basic />)

      expect(valuePart().children).toHaveLength(2)
      expect(spokenSpan().textContent).toBe(longForm({ minutes: 5 }))
      expect(spokenSpan()).not.toHaveAttribute('aria-hidden')
      expect(drawnSpan()).toHaveAttribute('aria-hidden', 'true')
      expect(drawnSpan().textContent).toBe(FIVE_MINUTES)
    })

    it('renders the Segments, SegmentLabels and Separators inside the aria-hidden span', async () => {
      await render(<SegmentsFixture />)

      for (const unit of ['days', 'hours', 'minutes', 'seconds'] as const) {
        expect(drawnSpan().contains(segment(unit))).toBe(true)
        expect(drawnSpan().contains(segmentLabel(unit))).toBe(true)
        expect(segment(unit).tagName).toBe('SPAN')
        expect(segmentLabel(unit).tagName).toBe('SPAN')
      }
      for (const index of [0, 1, 2]) {
        expect(drawnSpan().contains(byTestId(`separator-${index}`))).toBe(true)
        expect(byTestId(`separator-${index}`).tagName).toBe('SPAN')
      }
      expect(spokenSpan().textContent).toBe(longForm({ minutes: 5 }))
    })

    it('renders the status region as the Root’s last child: a polite, atomic status, empty', async () => {
      await render(<Basic />)

      expect(root().querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(region()).toBe(root().querySelector('[role="status"]'))
      expect(region().tagName).toBe('DIV')
      expect(region()).toHaveAttribute('aria-live', 'polite')
      expect(region()).toHaveAttribute('aria-atomic', 'true')
      expect(region().textContent).toBe('')
    })

    it('renders one status region per Root', async () => {
      await render(<Two />)

      expect(root().querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(root('-2').querySelectorAll('[role="status"]')).toHaveLength(1)
      expect(region()).not.toBe(region('-2'))
    })

    it('renders every Trigger as a type="button" button without aria-pressed', async () => {
      await render(<Every />)

      for (const action of [
        'toggle',
        'start',
        'pause',
        'resume',
        'reset',
        'restart',
        'add',
      ] as const) {
        expect(actionTrigger(action).tagName).toBe('BUTTON')
        expect(actionTrigger(action)).toHaveAttribute('type', 'button')
        expect(actionTrigger(action)).not.toHaveAttribute('aria-pressed')
      }
    })

    it('names an icon-only toggle "Start" by aria-label', async () => {
      await render(<Basic />)

      expect(trigger()).toHaveAttribute('aria-label', 'Start')
      expect(screen.getByRole('button', { name: 'Start' })).toBe(trigger())
    })

    it('names an icon-only add Trigger "Add" with the amount’s long form', async () => {
      await render(<Add />)

      const name = `Add ${longForm({ seconds: 30 })}`
      expect(byTestId('add')).toHaveAttribute('aria-label', name)
      expect(screen.getByRole('button', { name })).toBe(byTestId('add'))
    })

    it('writes no aria-label on a Trigger with text', async () => {
      await render(<Basic triggers={[{ action: 'toggle', testId: 'trigger', text: 'Go' }]} />)

      expect(trigger()).not.toHaveAttribute('aria-label')
      expect(screen.getByRole('button', { name: 'Go' })).toBe(trigger())
    })

    it('replaces the generated name with an aria-label prop', async () => {
      await render(
        <Basic
          triggers={[
            { action: 'toggle', testId: 'trigger', props: { 'aria-label': 'Run the quiz clock' } },
          ]}
        />,
      )

      expect(trigger()).toHaveAttribute('aria-label', 'Run the quiz clock')
      expect(screen.getByRole('button', { name: 'Run the quiz clock' })).toBe(trigger())
    })

    it('lets an aria-labelledby prop win over the generated name', async () => {
      await render(
        <div>
          <span id="external-name">Quiz clock</span>
          <Basic
            triggers={[
              {
                action: 'toggle',
                testId: 'trigger',
                props: { 'aria-labelledby': 'external-name' },
              },
            ]}
          />
        </div>,
      )

      expect(trigger()).toHaveAttribute('aria-labelledby', 'external-name')
      expect(screen.getByRole('button', { name: 'Quiz clock' })).toBe(trigger())
    })

    it('takes the app’s aria-label on a Value without a Label', async () => {
      await render(<Basic noLabel valueProps={{ 'aria-label': 'Quiz timer' }} />)

      expect(valuePart()).toHaveAttribute('aria-label', 'Quiz timer')
      expect(valuePart()).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('timer', { name: 'Quiz timer' })).toBe(valuePart())
    })
  })

  describe('actions', () => {
    useTimerClock()

    it.each(applies(AVAILABILITY))(
      'applies $action while $status, leading to $after',
      async ({ status: from, action, after }) => {
        const actionsRef: ActionsRef = { current: null }
        const onValueChange = vi.fn()
        await render(<Actions actionsRef={actionsRef} rootProps={{ onValueChange }} />)
        await reach(actionsRef, from)
        expect(status()).toBe(from)
        onValueChange.mockClear()

        expect(actionTrigger(action)).not.toHaveAttribute('aria-disabled')
        await press(actionTrigger(action))

        expect(status()).toBe(after)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(reasons(onValueChange)).toEqual(['trigger-press'])
      },
    )

    it.each(doesNotApply(AVAILABILITY))(
      'makes $action aria-disabled and focusable while $status, changing nothing when pressed',
      async ({ status: from, action }) => {
        const actionsRef: ActionsRef = { current: null }
        const onValueChange = vi.fn()
        await render(<Actions actionsRef={actionsRef} rootProps={{ onValueChange }} />)
        await reach(actionsRef, from)
        expect(status()).toBe(from)
        const before = actionsRef.current!.getValue()
        const text = drawn()
        onValueChange.mockClear()

        expect(actionTrigger(action)).toHaveAttribute('aria-disabled', 'true')
        expect(actionTrigger(action)).toHaveAttribute('data-disabled')
        expect(actionTrigger(action)).not.toHaveAttribute('disabled')
        actionTrigger(action).focus()
        expect(actionTrigger(action)).toHaveFocus()
        await press(actionTrigger(action))

        expect(onValueChange).not.toHaveBeenCalled()
        expect(status()).toBe(from)
        expect(actionsRef.current!.getValue()).toEqual(before)
        expect(drawn()).toBe(text)
        expect(actionTrigger(action)).toHaveFocus()
      },
    )

    it.each(applies(TARGET_AVAILABILITY))(
      'applies $action while $status with target, leading to $after',
      async ({ status: from, action, after }) => {
        const actionsRef: ActionsRef = { current: null }
        await render(
          <Target rootProps={{ actionsRef }} triggers={[{ action, testId: `action-${action}` }]} />,
        )
        await reachTarget(actionsRef, from)
        expect(status()).toBe(from)

        expect(actionTrigger(action)).not.toHaveAttribute('aria-disabled')
        await press(actionTrigger(action))

        expect(status()).toBe(after)
      },
    )

    it.each(doesNotApply(TARGET_AVAILABILITY))(
      'makes $action aria-disabled while $status with target, changing nothing when pressed',
      async ({ status: from, action }) => {
        const actionsRef: ActionsRef = { current: null }
        await render(
          <Target rootProps={{ actionsRef }} triggers={[{ action, testId: `action-${action}` }]} />,
        )
        await reachTarget(actionsRef, from)
        expect(status()).toBe(from)
        const text = drawn()

        expect(actionTrigger(action)).toHaveAttribute('aria-disabled', 'true')
        actionTrigger(action).focus()
        expect(actionTrigger(action)).toHaveFocus()
        await press(actionTrigger(action))

        expect(status()).toBe(from)
        expect(drawn()).toBe(text)
      },
    )

    it('starts, pauses, resumes and restarts with the toggle, its name following: "Start", "Pause", "Resume", "Restart"', async () => {
      await render(<Basic />)

      expect(trigger()).toHaveAccessibleName('Start')
      await press(trigger())
      expect(status()).toBe('running')
      expect(trigger()).toHaveAccessibleName('Pause')
      await tick(SECOND)
      await press(trigger())
      expect(status()).toBe('paused')
      expect(trigger()).toHaveAccessibleName('Resume')
      await press(trigger())
      expect(status()).toBe('running')
      expect(trigger()).toHaveAccessibleName('Pause')
      await tick(DURATION)
      expect(status()).toBe('completed')
      expect(trigger()).toHaveAccessibleName('Restart')
      await press(trigger())
      expect(status()).toBe('running')
      expect(drawn()).toBe(FIVE_MINUTES)
      expect(trigger()).toHaveAccessibleName('Pause')
    })

    it('loses no time over a pause: paused 600 ms after start and resumed, the next change comes 400 ms later', async () => {
      await render(<Basic />)

      await press(trigger())
      await tick(600)
      await press(trigger())
      await tick(5 * SECOND)
      expect(drawn()).toBe(FIVE_MINUTES)
      await press(trigger())
      await tick(399)
      expect(drawn()).toBe(FIVE_MINUTES)
      await tick(1)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 59 }))
    })

    it('resets to idle with the whole duration and the value { elapsed: 0, startedAt: null }', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      await press(trigger())
      await tick(3 * SECOND)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 57 }))
      await press(byTestId('reset'))

      expect(status()).toBe('idle')
      expect(drawn()).toBe(FIVE_MINUTES)
      expect(values(onValueChange).at(-1)).toEqual({ elapsed: 0, startedAt: null })
      expect(vi.getTimerCount()).toBe(0)
    })

    it('restarts from the current time with the value { elapsed: 0, startedAt: now }', async () => {
      const actionsRef: ActionsRef = { current: null }
      const onValueChange = vi.fn()
      await render(<Actions actionsRef={actionsRef} rootProps={{ onValueChange }} />)

      await press(actionTrigger('start'))
      await tick(3 * SECOND)
      await press(actionTrigger('restart'))

      expect(values(onValueChange).at(-1)).toEqual({ elapsed: 0, startedAt: T0 + 3 * SECOND })
      expect(status()).toBe('running')
      expect(drawn()).toBe(FIVE_MINUTES)
      await tick(SECOND)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 59 }))
    })

    it.each([
      { name: 'running', pause: false, elapsed: -30000, startedAt: T0 },
      { name: 'paused', pause: true, elapsed: -20000, startedAt: null },
    ])(
      'gives 30 seconds more while $name, lowering elapsed by the amount',
      async ({ pause, elapsed, startedAt }) => {
        const onValueChange = vi.fn()
        await render(<Add rootProps={{ onValueChange }} />)

        await press(trigger())
        await tick(10 * SECOND)
        if (pause) {
          await press(trigger())
        }
        expect(drawn()).toBe(digital({ minutes: 4, seconds: 50 }))
        await press(byTestId('add'))

        expect(drawn()).toBe(digital({ minutes: 5, seconds: 20 }))
        expect(values(onValueChange).at(-1)).toEqual({ elapsed, startedAt })
        expect(reasons(onValueChange).at(-1)).toBe('trigger-press')
      },
    )

    it.each([
      { name: 'idle', element: <Add />, setup: async () => {} },
      {
        name: 'completed',
        element: <Add />,
        setup: async () => {
          await press(trigger())
          await tick(DURATION)
        },
      },
      {
        name: 'in a stopwatch',
        element: (
          <Stopwatch
            triggers={[
              { action: 'toggle', testId: 'trigger' },
              { action: 'add', testId: 'add', props: { amount: 30000 } },
            ]}
          />
        ),
        setup: async () => {
          await press(trigger())
        },
      },
      {
        name: 'with target',
        element: <Target triggers={[{ action: 'add', testId: 'add', props: { amount: 30000 } }]} />,
        setup: async () => {},
      },
    ])('makes add unavailable $name', async ({ element, setup }) => {
      await render(element)
      await setup()
      const text = drawn()

      expect(byTestId('add')).toHaveAttribute('aria-disabled', 'true')
      await press(byTestId('add'))

      expect(drawn()).toBe(text)
    })

    it.each([{ status: 'running' }, { status: 'paused' }] as const)(
      'changes nothing for a negative amount while $status',
      async ({ status: from }) => {
        const actionsRef: ActionsRef = { current: null }
        const onValueChange = vi.fn()
        const onComplete = vi.fn()
        await render(<Actions actionsRef={actionsRef} rootProps={{ onValueChange, onComplete }} />)
        await reach(actionsRef, from)
        const text = drawn()
        onValueChange.mockClear()

        await perform(() => actionsRef.current!.add(-2 * DURATION))

        expect(status()).toBe(from)
        expect(drawn()).toBe(text)
        expect(onValueChange).not.toHaveBeenCalled()
        expect(onComplete).not.toHaveBeenCalled()
      },
    )

    it.each(AVAILABILITY)(
      'runs the same table through actionsRef: $action while $status leads to $after',
      async ({ status: from, action, after }) => {
        const actionsRef: ActionsRef = { current: null }
        const onValueChange = vi.fn()
        await render(<Actions actionsRef={actionsRef} rootProps={{ onValueChange }} />)
        await reach(actionsRef, from)
        expect(status()).toBe(from)
        onValueChange.mockClear()

        await perform(() => callAction(actionsRef, action))

        expect(status()).toBe(after ?? from)
        expect(reasons(onValueChange)).toEqual(after === null ? [] : ['imperative-action'])
      },
    )

    it.each(TARGET_AVAILABILITY)(
      'runs the target column through actionsRef: $action while $status leads to $after',
      async ({ status: from, action, after }) => {
        const actionsRef: ActionsRef = { current: null }
        await render(<Target rootProps={{ actionsRef }} />)
        await reachTarget(actionsRef, from)
        expect(status()).toBe(from)
        const text = drawn()

        await perform(() => callAction(actionsRef, action))

        expect(status()).toBe(after ?? from)
        if (after === null) {
          expect(drawn()).toBe(text)
        }
      },
    )

    it('reads the shown time and the value through actionsRef', async () => {
      const actionsRef: ActionsRef = { current: null }
      await render(<Actions actionsRef={actionsRef} />)

      await perform(() => actionsRef.current!.start())
      await tick(61500)

      expect(actionsRef.current!.getValue()).toEqual({ elapsed: 0, startedAt: T0 })
      expect(actionsRef.current!.getTime()).toEqual({
        total: 239000,
        negative: false,
        weeks: 0,
        days: 0,
        hours: 0,
        minutes: 3,
        seconds: 59,
        milliseconds: 0,
      })
    })

    it('writes no region message for a press', async () => {
      await render(<Basic />)
      const messages = watchRegion(region())

      await press(trigger())
      expect(announced()).toBe('')
      await tick(SECOND)
      await press(trigger())
      expect(announced()).toBe('')
      await press(trigger())
      expect(announced()).toBe('')
      await press(byTestId('reset'))
      expect(announced()).toBe('')
      expect(messages()).toEqual([])
    })
  })

  describe('ticking', () => {
    useTimerClock()

    it('shows a countdown rounded up: 5:00 at 999 ms, 4:59 at 1000 ms', async () => {
      await render(<Basic />)

      await press(trigger())
      await tick(999)
      expect(drawn()).toBe(FIVE_MINUTES)
      await tick(1)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 59 }))
    })

    it('shows a stopwatch rounded down: 0:00 at 999 ms, 0:01 at 1000 ms', async () => {
      await render(<Stopwatch />)

      await press(trigger())
      await tick(999)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 0 }))
      await tick(1)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 1 }))
    })

    it('runs one display timeout to each change of the shown time, next to the completion timeout', async () => {
      await render(<Basic />)

      await press(trigger())
      expect(vi.getTimerCount()).toBe(2)
      await nextTimer()
      expect(Date.now()).toBe(T0 + SECOND)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 59 }))
      expect(vi.getTimerCount()).toBe(2)
      await nextTimer()
      expect(Date.now()).toBe(T0 + 2 * SECOND)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 58 }))
      expect(vi.getTimerCount()).toBe(2)
    })

    it.each([
      { name: 'idle', run: async () => {} },
      {
        name: 'paused',
        run: async () => {
          await press(trigger())
          await tick(SECOND)
          await press(trigger())
        },
      },
      {
        name: 'completed',
        run: async () => {
          await press(trigger())
          await tick(DURATION)
        },
      },
    ])('schedules nothing while $name', async ({ name, run }) => {
      await render(<Basic />)

      await run()

      expect(status()).toBe(name)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('shows "4:59.9" with one fractional digit at interval 100', async () => {
      await render(<Fast />)

      await press(trigger())
      await tick(100)

      expect(drawn()).toBe(digital({ minutes: 4, seconds: 59.9 }, { fraction: 1 }))
      await tick(100)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 59.8 }, { fraction: 1 }))
    })

    it('shows whole minutes at interval 60000', async () => {
      await render(<Coarse />)

      expect(drawn()).toBe(digits(5, false))
      await press(trigger())
      await tick(59999)
      expect(drawn()).toBe(digits(5, false))
      await tick(1)
      expect(drawn()).toBe(digits(4, false))
      expect(spoken()).toBe(longForm({ minutes: 4 }))
    })

    it('shows the clock’s time on a late tick, not one step', async () => {
      await render(<Basic />)

      await press(trigger())
      moveWallClock(2500)
      await tick(SECOND)

      expect(Date.now()).toBe(T0 + 3500)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 57 }))
    })

    it('calls onTick once per change of the shown time', async () => {
      const onTick = vi.fn()
      await render(<Basic rootProps={{ onTick }} />)

      await press(trigger())
      await tick(3 * SECOND)

      expect(onTick.mock.calls.map((call) => call[0].total)).toEqual([299000, 298000, 297000])
      await tick(999)
      expect(onTick).toHaveBeenCalledTimes(3)
    })
  })

  describe('units and format', () => {
    useTimerClock()

    it.each([
      { name: '300000 as 5:00', props: {}, expected: () => FIVE_MINUTES },
      {
        name: '3725000 as 1:02:05',
        props: { duration: 3725000 },
        expected: () => digital({ hours: 1, minutes: 2, seconds: 5 }),
      },
      {
        name: '2 days 3:04:05 with the days in words',
        props: { duration: 2 * DAY + 3 * HOUR + 4 * MINUTE + 5 * SECOND },
        expected: () => digital({ days: 2, hours: 3, minutes: 4, seconds: 5 }),
      },
    ])('draws $name', async ({ props, expected }) => {
      await render(<Basic rootProps={props} />)

      expect(drawn()).toBe(expected())
    })

    it('balances from largestUnit "hours": 50:00:00', async () => {
      await render(<Hours />)

      expect(drawn()).toBe(digital({ hours: 50, minutes: 0, seconds: 0 }))
    })

    it('keeps the hours of a two-hour countdown at 59:59 left: 0:59:59', async () => {
      await render(
        <Basic
          rootProps={{ duration: 2 * HOUR, defaultValue: { elapsed: 3601000, startedAt: null } }}
        />,
      )

      expect(drawn()).toBe(digital({ hours: 0, minutes: 59, seconds: 59 }))
    })

    it('gains the hours of a stopwatch at 1:00:00', async () => {
      await render(
        <Stopwatch rootProps={{ defaultValue: { elapsed: 3599000, startedAt: null } }} />,
      )

      expect(drawn()).toBe(digital({ minutes: 59, seconds: 59 }))
      await press(trigger())
      await tick(SECOND)
      expect(drawn()).toBe(digital({ hours: 1, minutes: 0, seconds: 0 }))
    })

    it('writes the datetime as a duration string: P2DT3H4M5S', async () => {
      await render(<Basic rootProps={{ duration: 2 * DAY + 3 * HOUR + 4 * MINUTE + 5 * SECOND }} />)

      expect(valuePart()).toHaveAttribute('datetime', 'P2DT3H4M5S')
    })

    it('leaves the zero units out of the long form: "1 hour, 5 seconds"', async () => {
      await render(<Basic rootProps={{ duration: HOUR + 5 * SECOND }} />)

      expect(spoken()).toBe(longForm({ hours: 1, seconds: 5 }))
    })

    it('speaks "0 seconds" at zero', async () => {
      await render(<Basic />)

      await press(trigger())
      await tick(DURATION)

      expect(spoken()).toBe(longForm({ seconds: 0 }))
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 0 }))
    })

    it.each([
      {
        name: 'the first one, days, unpadded at largestUnit',
        units: ['days', 'hours', 'minutes', 'seconds'] as const,
        props: {},
        expected: {
          days: digits(0, false),
          hours: digits(1, true),
          minutes: digits(2, true),
          seconds: digits(5, true),
        },
      },
      {
        name: 'the first one, hours, padded below largestUnit',
        units: ['hours', 'minutes', 'seconds'] as const,
        props: {},
        expected: { hours: digits(1, true), minutes: digits(2, true), seconds: digits(5, true) },
      },
      {
        name: 'the first one, hours, unpadded at largestUnit "hours"',
        units: ['hours', 'minutes', 'seconds'] as const,
        props: { largestUnit: 'hours' },
        expected: { hours: digits(1, false), minutes: digits(2, true), seconds: digits(5, true) },
      },
    ])('pads the Segments, $name', async ({ units, props, expected }) => {
      await render(<Basic segments={[...units]} rootProps={{ duration: 3725000, ...props }} />)

      for (const unit of units) {
        expect(segment(unit).textContent).toBe(expected[unit as keyof typeof expected])
      }
    })

    it('words the SegmentLabels by their value: "minute", "minutes", and unitDisplay "short"', async () => {
      const { setProps } = await render(
        <Basic segments={['minutes', 'seconds']} rootProps={{ duration: 61000 }} />,
      )

      expect(segmentLabel('minutes').textContent).toBe(unitWord('minutes', 1))
      expect(segmentLabel('seconds').textContent).toBe(unitWord('seconds', 1))
      await setProps({ rootProps: { duration: 2 * MINUTE } })
      expect(segmentLabel('minutes').textContent).toBe(unitWord('minutes', 2))
      expect(segmentLabel('seconds').textContent).toBe(unitWord('seconds', 0))
      await setProps({
        rootProps: { duration: 2 * MINUTE },
        segmentLabelProps: { unitDisplay: 'short' },
      })
      expect(segmentLabel('minutes').textContent).toBe(unitWord('minutes', 2, 'short'))
    })

    it('replaces a SegmentLabel’s word with its children', async () => {
      await render(
        <Timer.Root duration={DURATION}>
          <Timer.Value aria-label="Quiz timer">
            <Timer.Segment unit="minutes" />
            <Timer.SegmentLabel unit="minutes" data-testid="segment-label-minutes">
              m
            </Timer.SegmentLabel>
          </Timer.Value>
        </Timer.Root>,
      )

      expect(segmentLabel('minutes').textContent).toBe('m')
    })

    it('draws the locale’s time separator in a Separator, replaced by its children', async () => {
      const { setProps } = await render(<Basic segments={['minutes', 'seconds']} />)

      expect(byTestId('separator-0').textContent).toBe(timeSeparator())
      await setProps({ separatorProps: { children: ' / ' } })
      expect(byTestId('separator-0').textContent).toBe(' / ')
    })

    it('draws "0:05,3" with interval 100 and speaks "1 Stunde, 4 Minuten und 59 Sekunden" in de-DE', async () => {
      const { setProps } = await render(
        <Basic rootProps={{ locale: 'de-DE', interval: 100, duration: 5300 }} />,
      )

      expect(drawn()).toBe(digital({ minutes: 0, seconds: 5.3 }, { locale: 'de-DE', fraction: 1 }))
      await setProps({ rootProps: { locale: 'de-DE', duration: HOUR + 4 * MINUTE + 59 * SECOND } })
      expect(spoken()).toBe(longForm({ hours: 1, minutes: 4, seconds: 59 }, 'de-DE'))
    })

    it('draws "1.04.05" in fi', async () => {
      await render(<Basic rootProps={{ locale: 'fi', duration: 3845000 }} />)

      expect(drawn()).toBe(digital({ hours: 1, minutes: 4, seconds: 5 }, { locale: 'fi' }))
    })

    it('draws Arabic digits in ar-EG', async () => {
      await render(<Basic rootProps={{ locale: 'ar-EG' }} />)

      expect(drawn()).toBe(digital({ minutes: 5, seconds: 0 }, { locale: 'ar-EG' }))
      expect(drawn()).toMatch(/[٠-٩]/)
    })
  })

  describe('completion', () => {
    useTimerClock()

    it('reports { elapsed: 300000, startedAt: null } with reason complete, then onComplete with overdue 0, then "Time is up", once', async () => {
      const order: string[] = []
      const onValueChange = vi.fn((_value: TimerValue, details: any) => {
        order.push(`value:${details.reason}:${announced()}`)
      })
      const onComplete = vi.fn((_details: any) => {
        order.push(`complete:${announced()}`)
      })
      await render(<Basic rootProps={{ onValueChange, onComplete }} />)

      await press(trigger())
      await tick(DURATION - 1)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(1)

      expect(order).toEqual(['value:trigger-press:', 'value:complete:', 'complete:'])
      expect(values(onValueChange).at(-1)).toEqual({ elapsed: DURATION, startedAt: null })
      expect(onComplete.mock.calls[0][0]).toMatchObject({ reason: 'complete', overdue: 0 })
      expect(announced()).toBe('Time is up')
      expect(status()).toBe('completed')
      await tick(10 * SECOND)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(reasons(onValueChange)).toEqual(['trigger-press', 'complete'])
    })

    it('shows completed for a controlled value the app does not update, completing once', async () => {
      const onValueChange = vi.fn()
      const onComplete = vi.fn()
      await render(
        <Controlled
          frozen
          initial={{ elapsed: 0, startedAt: T0 }}
          onValueChange={onValueChange}
          rootProps={{ onComplete }}
        />,
      )

      expect(status()).toBe('running')
      await tick(DURATION)

      expect(status()).toBe('completed')
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 0 }))
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(reasons(onValueChange)).toEqual(['complete'])
      await tick(10 * SECOND)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('completes at mount a value already past its end, with the overdue time', async () => {
      const onComplete = vi.fn()
      await render(
        <Basic
          rootProps={{ onComplete, defaultValue: { elapsed: 0, startedAt: T0 - DURATION - 10000 } }}
        />,
      )
      await settle()

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].overdue).toBe(10000)
      expect(status()).toBe('completed')
    })

    it('completes a stopwatch with duration at its limit', async () => {
      const onComplete = vi.fn()
      const onValueChange = vi.fn()
      await render(<StopwatchLimit rootProps={{ onComplete, onValueChange }} />)

      await press(trigger())
      await tick(9999)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(1)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(values(onValueChange).at(-1)).toEqual({ elapsed: 10000, startedAt: null })
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 10 }))
      expect(status()).toBe('completed')
    })

    it('says nothing at completion with labels.completed ""', async () => {
      const onComplete = vi.fn()
      await render(<Silent rootProps={{ onComplete }} />)
      const messages = watchRegion(region())

      await press(trigger())
      await tick(DURATION)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(region().textContent).toBe('')
      expect(messages()).toEqual([])
    })

    it('completes each Root on its own', async () => {
      const onFirst = vi.fn()
      const onSecond = vi.fn()
      await render(<Two first={{ onComplete: onFirst }} second={{ onComplete: onSecond }} />)

      await press(trigger())
      await press(trigger('-2'))
      await tick(10 * SECOND)

      expect(onSecond).toHaveBeenCalledTimes(1)
      expect(announced('-2')).toBe('Time is up')
      expect(onFirst).not.toHaveBeenCalled()
      expect(announced()).toBe('')
      expect(status()).toBe('running')
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 50 }))
    })

    it('fires nothing after unmount', async () => {
      const onTick = vi.fn()
      const onComplete = vi.fn()
      const onValueChange = vi.fn()
      const { unmount } = await render(<Basic rootProps={{ onTick, onComplete, onValueChange }} />)

      await press(trigger())
      onValueChange.mockClear()
      unmount()
      await tick(DURATION + MINUTE)

      expect(onTick).not.toHaveBeenCalled()
      expect(onComplete).not.toHaveBeenCalled()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  describe('prop: overtime', () => {
    useTimerClock()

    it('counts past zero: "-0:05", "5 seconds over", data-overtime on every part, --timer-progress 1', async () => {
      await render(<Overtime />)

      await press(trigger())
      await tick(DURATION)
      expect(root()).not.toHaveAttribute('data-overtime')
      await tick(5 * SECOND)

      expect(drawn()).toBe(digital({ minutes: 0, seconds: 5 }, { negative: true }))
      expect(spoken()).toBe(`${longForm({ seconds: 5 })} over`)
      for (const testId of ['root', 'label', 'value', 'trigger', 'reset']) {
        expect(byTestId(testId)).toHaveAttribute('data-overtime')
      }
      expect(root().style.getPropertyValue('--timer-progress')).toBe('1')
    })

    it('completes once at zero, without a value change, and runs on', async () => {
      const onComplete = vi.fn()
      const onValueChange = vi.fn()
      await render(<Overtime rootProps={{ onComplete, onValueChange }} />)

      await press(trigger())
      await tick(DURATION)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].overdue).toBe(0)
      expect(announced()).toBe('Time is up')
      await tick(10 * SECOND)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(reasons(onValueChange)).toEqual(['trigger-press'])
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 10 }, { negative: true }))
    })

    it('counts a stopwatch past its limit', async () => {
      const onComplete = vi.fn()
      await render(<StopwatchLimit rootProps={{ overtime: true, onComplete }} />)

      await press(trigger())
      await tick(12 * SECOND)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 12 }))
      expect(root()).toHaveAttribute('data-overtime')
    })
  })

  describe('hidden page', () => {
    useTimerClock()

    it('completes on time while hidden with only the completion timeout, then shows 0:00 with one onTick back to visible', async () => {
      const onTick = vi.fn()
      const onComplete = vi.fn()
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onTick, onComplete, onValueChange }} />)

      await press(trigger())
      await tick(MINUTE)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 0 }))
      await setPageHidden(true)
      onTick.mockClear()
      expect(vi.getTimerCount()).toBe(1)

      await tick(4 * MINUTE - 1)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(1)
      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].overdue).toBe(0)
      expect(reasons(onValueChange).at(-1)).toBe('complete')
      expect(announced()).toBe('Time is up')
      expect(onTick).not.toHaveBeenCalled()

      await setPageHidden(false)
      expect(onTick).toHaveBeenCalledTimes(1)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 0 }))
    })

    it('says only the last milestone crossed while hidden: "10 seconds left"', async () => {
      await render(<Milestones />)
      const messages = watchRegion(region())

      await press(trigger())
      await tick(3 * MINUTE)
      await setPageHidden(true)
      await tick(115 * SECOND)
      expect(messages()).toEqual([])
      await setPageHidden(false)

      expect(messages()).toEqual([`${longForm({ seconds: 10 })} left`])
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 5 }))
    })

    it.each([
      { name: 'pageshow', fire: () => firePageShow() },
      { name: 'a window focus', fire: () => fireWindowFocus() },
    ])('resyncs on $name: one onTick and the current time', async ({ fire }) => {
      const onTick = vi.fn()
      await render(<Basic rootProps={{ onTick }} />)

      await press(trigger())
      await tick(MINUTE)
      await setPageHidden(true)
      await tick(MINUTE)
      onTick.mockClear()
      // Visible again without a visibilitychange, as a restored page or a returning window.
      await setPageHidden(null)
      await fire()

      expect(onTick).toHaveBeenCalledTimes(1)
      expect(onTick.mock.calls[0][0].total).toBe(3 * MINUTE)
      expect(drawn()).toBe(digital({ minutes: 3, seconds: 0 }))
    })

    it('never pauses the run', async () => {
      const onValueChange = vi.fn()
      await render(<Basic rootProps={{ onValueChange }} />)

      await press(trigger())
      await setPageHidden(true)
      await tick(MINUTE)

      expect(status()).toBe('running')
      expect(reasons(onValueChange)).toEqual(['trigger-press'])
      await setPageHidden(false)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 0 }))
    })
  })

  describe('long delays', () => {
    useTimerClock()

    it('arms a target 30 days ahead in steps: not complete after 2147483647 ms, complete at 30 days exactly', async () => {
      const onComplete = vi.fn()
      await render(<Target offset={30 * DAY} rootProps={{ onComplete }} />)
      // Hidden, so only the completion timeout runs over the 30 days.
      await setPageHidden(true)

      await tick(2147483647)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(30 * DAY - 2147483647 - 1)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(1)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].overdue).toBe(0)
    })
  })

  describe('wall clock running backwards', () => {
    useTimerClock()

    it('holds the shown time at 4:57 when the clock is set back 10 s, and moves on once the clock passes it', async () => {
      await render(<Basic />)

      await press(trigger())
      await tick(3 * SECOND)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 57 }))
      moveWallClock(-10 * SECOND)

      for (let second = 1; second <= 10; second += 1) {
        // eslint-disable-next-line no-await-in-loop
        await tick(SECOND)
        expect(drawn()).toBe(digital({ minutes: 4, seconds: 57 }))
      }
      await tick(SECOND)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 56 }))
    })

    it('completes when the wall clock reaches the end, 10 s later than first armed', async () => {
      const onComplete = vi.fn()
      await render(<Basic rootProps={{ onComplete }} />)

      await press(trigger())
      await tick(3 * SECOND)
      moveWallClock(-10 * SECOND)
      await tick(DURATION - 3 * SECOND)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(10 * SECOND - 1)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(1)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].overdue).toBe(0)
    })

    it('believes a clock set forward 10 s on the next tick', async () => {
      await render(<Basic />)

      await press(trigger())
      await tick(3 * SECOND)
      moveWallClock(10 * SECOND)
      await tick(SECOND)

      expect(drawn()).toBe(digital({ minutes: 4, seconds: 46 }))
    })
  })

  describe('prop: now', () => {
    useTimerClock()

    it('decides the time by a driven now, not by Date', async () => {
      let current = T0 + 2 * MINUTE
      const onValueChange = vi.fn()
      await render(<Clock now={() => current} rootProps={{ onValueChange }} />)

      await press(trigger())
      expect(values(onValueChange)[0]).toEqual({ elapsed: 0, startedAt: T0 + 2 * MINUTE })
      current += 5 * SECOND
      await tick(SECOND)

      expect(drawn()).toBe(digital({ minutes: 4, seconds: 55 }))
    })

    it('counts a target down from a server offset', async () => {
      await render(<Target offset={MINUTE} rootProps={{ now: () => Date.now() + 30 * SECOND }} />)

      expect(drawn()).toBe(digital({ minutes: 0, seconds: 30 }))
    })

    it('warns once for a now that does not advance', async () => {
      await render(<Clock now={() => T0} />)

      await expect(async () => {
        await press(trigger())
        await tick(5 * SECOND)
      }).toWarnDev('now')
    })
  })

  describe('prop: target', () => {
    useTimerClock()

    it('runs from mount with autoStart off', async () => {
      const onValueChange = vi.fn()
      await render(<Target rootProps={{ onValueChange }} />)

      expect(status()).toBe('running')
      expect(drawn()).toBe(digital({ minutes: 1, seconds: 0 }))
      await tick(SECOND)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 59 }))
    })

    function mountTarget(offset: number) {
      const options = { target: T0 + offset, locale: 'en-US' }
      const instance = createInstance(timerPrimitive, { host: createTestHost().host(), options })
      const { controller, attachRoot } = instance.api
      let detach = attachRoot(document.createElement('div'))
      onTestFinished(() => {
        detach()
        instance.destroy()
      })
      return {
        snapshot: () => controller.getSnapshot(),
        pause: controller.actions.pause,
        replace(next: number) {
          detach()
          instance.update({ ...options, target: T0 + next })
          detach = attachRoot(document.createElement('section'))
        },
      }
    }

    it('keeps the original target units when the root changes element', async () => {
      const timer = mountTarget(HOUR)
      await tick(SECOND)
      const expected = digital({ hours: 0, minutes: 59, seconds: 59 })
      expect(timer.snapshot().formatted).toBe(expected)
      timer.replace(HOUR)
      expect(timer.snapshot().formatted).toBe(expected)
    })

    it('starts the replacement target even when the paused root changes element', async () => {
      const timer = mountTarget(10 * SECOND)
      timer.pause()
      expect(timer.snapshot().status).toBe('paused')
      timer.replace(30 * SECOND)
      await tick(SECOND)
      expect(timer.snapshot().formatted).toBe(digital({ minutes: 0, seconds: 29 }))
      expect(timer.snapshot().status).toBe('running')
    })

    it('freezes the drawn and spoken time while paused and jumps to the current time on resume', async () => {
      await render(<Target triggers={[{ action: 'toggle', testId: 'trigger' }]} />)

      await tick(SECOND)
      await press(trigger())
      await tick(10 * SECOND)
      expect(status()).toBe('paused')
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 59 }))
      expect(spoken()).toBe(longForm({ seconds: 59 }))
      await press(trigger())

      expect(drawn()).toBe(digital({ minutes: 0, seconds: 49 }))
      expect(spoken()).toBe(longForm({ seconds: 49 }))
    })

    it('completes at the instant while paused, ending the pause', async () => {
      const onComplete = vi.fn()
      await render(
        <Target triggers={[{ action: 'toggle', testId: 'trigger' }]} rootProps={{ onComplete }} />,
      )

      await tick(SECOND)
      await press(trigger())
      expect(status()).toBe('paused')
      await tick(59 * SECOND - 1)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(1)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].overdue).toBe(0)
      expect(status()).toBe('completed')
      expect(root()).not.toHaveAttribute('data-paused')
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 0 }))
    })

    it.each([
      { name: 'value', props: { value: { elapsed: 0, startedAt: null } } },
      { name: 'defaultValue', props: { defaultValue: { elapsed: 0, startedAt: null } } },
      { name: 'duration', props: { duration: DURATION } },
    ])('warns for $name next to target, ignoring it', async ({ props }) => {
      await expect(async () => {
        await render(<Target rootProps={props} />)
        await settle()
      }).toWarnDev('target')
      expect(drawn()).toBe(digital({ minutes: 1, seconds: 0 }))
    })
  })

  describe('prop: announce', () => {
    useTimerClock()

    it('says "1 minute left" at 1:00 and "10 seconds left" at 0:10, each once', async () => {
      await render(<Milestones />)
      const messages = watchRegion(region())

      await press(trigger())
      await tick(4 * MINUTE - 1)
      expect(announced()).toBe('')
      await tick(1)
      expect(announced()).toBe(`${longForm({ minutes: 1 })} left`)
      await tick(50 * SECOND)
      expect(announced()).toBe(`${longForm({ seconds: 10 })} left`)
      await tick(5 * SECOND)

      expect(messages()).toEqual([
        `${longForm({ minutes: 1 })} left`,
        `${longForm({ seconds: 10 })} left`,
      ])
    })

    it('says "1 minute elapsed" in a stopwatch', async () => {
      await render(<Stopwatch rootProps={{ announce: [MINUTE] }} />)

      await press(trigger())
      await tick(MINUTE - 1)
      expect(announced()).toBe('')
      await tick(1)

      expect(announced()).toBe(`${longForm({ minutes: 1 })} elapsed`)
    })

    it('clears the region on restart, so the same text is a new message', async () => {
      const actionsRef: ActionsRef = { current: null }
      await render(<Milestones rootProps={{ actionsRef }} />)
      const messages = watchRegion(region())
      const oneMinute = `${longForm({ minutes: 1 })} left`

      await press(trigger())
      await tick(4 * MINUTE)
      expect(announced()).toBe(oneMinute)
      await perform(() => actionsRef.current!.restart())
      expect(region().textContent).toBe('')
      await tick(4 * MINUTE)

      expect(messages()).toEqual([oneMinute, oneMinute])
    })

    it('replaces {time} in the labels', async () => {
      await render(<Milestones rootProps={{ labels: { remaining: 'Only {time} to go' } }} />)

      await press(trigger())
      await tick(4 * MINUTE)

      expect(announced()).toBe(`Only ${longForm({ minutes: 1 })} to go`)
    })
  })

  describe('controlled', () => {
    useTimerClock()

    it('calls onValueChange on presses and completion only, never per tick', async () => {
      const onValueChange = vi.fn()
      await render(<Controlled onValueChange={onValueChange} />)

      await press(trigger())
      expect(reasons(onValueChange)).toEqual(['trigger-press'])
      await tick(DURATION - 1)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 1 }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await tick(1)

      expect(reasons(onValueChange)).toEqual(['trigger-press', 'complete'])
    })

    it.each([
      { name: 'trigger-press', run: async () => press(trigger()), event: 'click' },
      { name: 'imperative-action', run: null, event: 'base-ui' },
    ])('keeps idle when a start with reason $name is canceled', async ({ name, run, event }) => {
      const actionsRef: ActionsRef = { current: null }
      const onValueChange = vi.fn((_value: TimerValue, details: any) => details.cancel())
      await render(<Basic rootProps={{ onValueChange, actionsRef }} />)

      if (run) {
        await run()
      } else {
        await perform(() => actionsRef.current!.start())
      }

      expect(reasons(onValueChange)).toEqual([name])
      expect(onValueChange.mock.calls[0][1].event.type).toBe(event)
      expect(onValueChange.mock.calls[0][1].isCanceled).toBe(true)
      expect(status()).toBe('idle')
      await tick(SECOND)
      expect(drawn()).toBe(FIVE_MINUTES)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('completes in spite of a canceled complete change', async () => {
      const onComplete = vi.fn()
      const onValueChange = vi.fn((_value: TimerValue, details: any) => {
        if (details.reason === 'complete') {
          details.cancel()
        }
      })
      await render(<Basic rootProps={{ onValueChange, onComplete }} />)

      await press(trigger())
      await tick(DURATION)

      expect(reasons(onValueChange)).toEqual(['trigger-press', 'complete'])
      expect(status()).toBe('completed')
      expect(onComplete).toHaveBeenCalledTimes(1)
    })

    it('re-arms the display and completion timeouts on an outside value change', async () => {
      const onComplete = vi.fn()
      await render(
        <Controlled
          next={() => ({ elapsed: DURATION - 10 * SECOND, startedAt: Date.now() })}
          rootProps={{ onComplete }}
        />,
      )

      expect(status()).toBe('idle')
      await press(byTestId('set-value'))
      expect(status()).toBe('running')
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 10 }))
      await tick(SECOND)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 9 }))
      await tick(9 * SECOND - 1)
      expect(onComplete).not.toHaveBeenCalled()
      await tick(1)

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(onComplete.mock.calls[0][0].overdue).toBe(0)
    })
  })

  describe('prop: disabled', () => {
    useTimerClock()

    it('makes every Trigger aria-disabled and focusable, ignoring presses', async () => {
      const onValueChange = vi.fn()
      await render(<Disabled rootProps={{ onValueChange }} />)

      for (const action of [
        'toggle',
        'start',
        'pause',
        'resume',
        'reset',
        'restart',
        'add',
      ] as const) {
        expect(actionTrigger(action)).toHaveAttribute('aria-disabled', 'true')
        expect(actionTrigger(action)).not.toHaveAttribute('disabled')
        actionTrigger(action).focus()
        expect(actionTrigger(action)).toHaveFocus()
        // eslint-disable-next-line no-await-in-loop
        await press(actionTrigger(action))
      }

      expect(onValueChange).not.toHaveBeenCalled()
      expect(status()).toBe('idle')
    })

    it('sets data-disabled on every part, and none when enabled', async () => {
      const { setProps } = await render(
        <Basic segments={['minutes', 'seconds']} rootProps={{ disabled: true }} />,
      )
      const parts = [
        'root',
        'label',
        'value',
        'trigger',
        'reset',
        'segment-minutes',
        'segment-label-minutes',
        'separator-0',
      ]

      for (const testId of parts) {
        expect(byTestId(testId)).toHaveAttribute('data-disabled')
      }
      await setProps({ rootProps: { disabled: false } })
      for (const testId of parts.filter((part) => part !== 'reset')) {
        expect(byTestId(testId)).not.toHaveAttribute('data-disabled')
      }
      expect(byTestId('reset')).toHaveAttribute('data-disabled')
    })

    it('lets the run continue', async () => {
      await render(<Disabled rootProps={{ defaultValue: { elapsed: 0, startedAt: T0 } }} />)

      expect(status()).toBe('running')
      await tick(SECOND)
      expect(drawn()).toBe(digital({ minutes: 4, seconds: 59 }))
    })

    it('still acts through actionsRef', async () => {
      const actionsRef: ActionsRef = { current: null }
      const onValueChange = vi.fn()
      await render(<Disabled rootProps={{ actionsRef, onValueChange }} />)

      await perform(() => actionsRef.current!.start())

      expect(status()).toBe('running')
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
    })
  })

  describe('data attributes and state', () => {
    useTimerClock()

    it('sets one status attribute at a time on every part', async () => {
      await render(<Basic segments={['minutes', 'seconds']} />)
      const parts = [
        'root',
        'label',
        'value',
        'trigger',
        'reset',
        'segment-minutes',
        'segment-label-minutes',
        'separator-0',
      ]
      const expectStatus = (expected: TimerStatus) => {
        for (const testId of parts) {
          expect(statusAttributes(byTestId(testId))).toEqual([`data-${expected}`])
        }
      }

      expectStatus('idle')
      await press(trigger())
      expectStatus('running')
      await tick(SECOND)
      await press(trigger())
      expectStatus('paused')
      await press(trigger())
      await tick(DURATION)
      expectStatus('completed')
    })

    it('sets data-action on the Triggers and data-unit on the Segments and SegmentLabels', async () => {
      await render(<Basic segments={['minutes', 'seconds']} />)

      expect(trigger()).toHaveAttribute('data-action', 'toggle')
      expect(byTestId('reset')).toHaveAttribute('data-action', 'reset')
      expect(segment('minutes')).toHaveAttribute('data-unit', 'minutes')
      expect(segment('seconds')).toHaveAttribute('data-unit', 'seconds')
      expect(segmentLabel('minutes')).toHaveAttribute('data-unit', 'minutes')
    })

    it('passes status, mode, overtime, disabled and pending to every part’s className function, with unit and action', async () => {
      await render(
        <Basic
          segments={['minutes']}
          rootProps={{ className: stateClass }}
          labelProps={{ className: stateClass }}
          valueProps={{ className: stateClass }}
          segmentProps={{ className: (state: any) => `${stateClass(state)} unit-${state.unit}` }}
          segmentLabelProps={{
            className: (state: any) => `${stateClass(state)} unit-${state.unit}`,
          }}
          triggers={[
            {
              action: 'toggle',
              testId: 'trigger',
              props: { className: (state: any) => `${stateClass(state)} action-${state.action}` },
            },
          ]}
        />,
      )
      const parts = [
        'root',
        'label',
        'value',
        'trigger',
        'segment-minutes',
        'segment-label-minutes',
      ]

      for (const testId of parts) {
        expect(byTestId(testId)).toHaveClass(
          'status-idle',
          'mode-countdown',
          'overtime-false',
          'disabled-false',
          'pending-false',
        )
      }
      expect(segment('minutes')).toHaveClass('unit-minutes')
      expect(segmentLabel('minutes')).toHaveClass('unit-minutes')
      expect(trigger()).toHaveClass('action-toggle')
      await press(trigger())
      for (const testId of parts) {
        expect(byTestId(testId)).toHaveClass('status-running')
      }
    })

    it('sets --timer-progress 0.5 at half the duration', async () => {
      await render(<Basic />)

      expect(root().style.getPropertyValue('--timer-progress')).toBe('0')
      await press(trigger())
      await tick(DURATION / 2)
      expect(root().style.getPropertyValue('--timer-progress')).toBe('0.5')
    })

    it('sets no --timer-progress without a duration', async () => {
      await render(<Stopwatch />)

      await press(trigger())
      await tick(SECOND)
      expect(drawn()).toBe(digital({ minutes: 0, seconds: 1 }))
      expect(root().style.getPropertyValue('--timer-progress')).toBe('')
    })
  })

  describe.skipIf(isJSDOM)('focus', () => {
    // Real frames: the browser's focus fixup runs in a rendering update, which jsdom has none of.
    useTimerClock({ frames: false })

    it('keeps focus on the toggle through start, pause, completion and restart', async () => {
      await render(<Basic />)
      trigger().focus()
      expect(trigger()).toHaveFocus()

      await press(trigger())
      await waitSingleFrame()
      expect(trigger()).toHaveFocus()
      await press(trigger())
      await waitSingleFrame()
      expect(trigger()).toHaveFocus()
      await press(trigger())
      await tick(DURATION)
      expect(status()).toBe('completed')
      await waitSingleFrame()
      expect(trigger()).toHaveFocus()
      await press(trigger())
      await waitSingleFrame()
      expect(status()).toBe('running')
      expect(trigger()).toHaveFocus()
    })

    it('keeps focus on a pause Trigger when the run completes under it', async () => {
      await render(<Separate />)

      await press(byTestId('start'))
      byTestId('pause').focus()
      expect(byTestId('pause')).toHaveFocus()
      await tick(DURATION)
      await waitSingleFrame()

      expect(byTestId('pause')).toHaveAttribute('aria-disabled', 'true')
      expect(byTestId('pause')).toHaveFocus()
    })
  })

  describe.skipIf(isJSDOM)('real clock', () => {
    it('changes a 2000 ms countdown’s text no earlier than each boundary and within 50 ms after it, completing within 50 ms of 2000 ms', async () => {
      const actionsRef: ActionsRef = { current: null }
      const completedAt: number[] = []
      await render(
        <Basic
          rootProps={{ duration: 2000, actionsRef, onComplete: () => completedAt.push(Date.now()) }}
        />,
      )
      const changes: Array<{ text: string; at: number }> = []
      const observer = new MutationObserver(() => {
        changes.push({ text: drawn() ?? '', at: Date.now() })
      })
      observer.observe(drawnSpan(), { childList: true, characterData: true, subtree: true })
      onTestFinished(() => observer.disconnect())

      await perform(() => actionsRef.current!.start())
      const startedAt = actionsRef.current!.getValue().startedAt!
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 2300)
        })
      })

      const first = changes.find((change) => change.text === digital({ minutes: 0, seconds: 1 }))!
      const last = changes.find((change) => change.text === digital({ minutes: 0, seconds: 0 }))!
      expect(first.at - startedAt).toBeGreaterThanOrEqual(1000)
      expect(first.at - startedAt).toBeLessThanOrEqual(1050)
      expect(last.at - startedAt).toBeGreaterThanOrEqual(2000)
      expect(last.at - startedAt).toBeLessThanOrEqual(2050)
      expect(completedAt).toHaveLength(1)
      expect(completedAt[0] - startedAt).toBeGreaterThanOrEqual(2000)
      expect(completedAt[0] - startedAt).toBeLessThanOrEqual(2050)
    })

    it('changes on animation frames at interval 16', async () => {
      const actionsRef: ActionsRef = { current: null }
      await render(<Basic rootProps={{ duration: 2000, interval: 16, actionsRef }} />)
      const frames = vi.spyOn(window, 'requestAnimationFrame')
      onTestFinished(() => frames.mockRestore())
      const texts = new Set<string>()
      const observer = new MutationObserver(() => {
        texts.add(drawn() ?? '')
      })
      observer.observe(drawnSpan(), { childList: true, characterData: true, subtree: true })
      onTestFinished(() => observer.disconnect())

      await perform(() => actionsRef.current!.start())
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 300)
        })
      })

      expect(frames.mock.calls.length).toBeGreaterThanOrEqual(5)
      expect(texts.size).toBeGreaterThanOrEqual(5)
    })
  })

  describe('server rendering and hydration', () => {
    useTimerClock()

    it('renders "5:00", "5 minutes", datetime PT5M, the empty region and the Trigger’s aria-label on the server', async () => {
      const { container } = await renderToString(<Basic />)
      const server = (testId: string) =>
        container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!

      expect(drawnSpan(server('value')).textContent).toBe(
        digital({ minutes: 5, seconds: 0 }, { locale: 'en-US' }),
      )
      expect(spokenSpan(server('value')).textContent).toBe(longForm({ minutes: 5 }, 'en-US'))
      expect(server('value')).toHaveAttribute('datetime', 'PT5M')
      const statusRegion = server('root').lastElementChild!
      expect(statusRegion).toHaveAttribute('role', 'status')
      expect(statusRegion.textContent).toBe('')
      expect(server('trigger')).toHaveAttribute('aria-label', 'Start')
      expect(server('root')).toHaveAttribute('data-idle')
    })

    it('renders a running value’s elapsed on the server and while hydrating, then the clock’s time after mount', async () => {
      const element = (
        <Basic rootProps={{ defaultValue: { elapsed: MINUTE, startedAt: T0 - 5 * SECOND } }} />
      )
      const { container, hydrate } = await renderToString(element)
      const server = container.querySelector<HTMLElement>('[data-testid="value"]')!
      expect(drawnSpan(server).textContent).toBe(
        digital({ minutes: 4, seconds: 0 }, { locale: 'en-US' }),
      )

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(drawn()).toBe(digital({ minutes: 3, seconds: 55 }))
      expect(status()).toBe('running')
    })

    it('renders a target countdown pending: empty spans, no datetime, data-pending on every part; it hydrates without a mismatch, then fills in', async () => {
      const { container, hydrate } = await renderToString(
        <Target segments={['minutes', 'seconds']} />,
      )
      const server = (testId: string) =>
        container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!

      expect(spokenSpan(server('value')).textContent).toBe('')
      expect(server('segment-minutes').textContent).toBe('')
      expect(server('segment-seconds').textContent).toBe('')
      expect(server('value')).not.toHaveAttribute('datetime')
      for (const testId of [
        'root',
        'label',
        'value',
        'trigger',
        'segment-minutes',
        'segment-label-minutes',
      ]) {
        expect(server(testId)).toHaveAttribute('data-pending')
      }

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(root()).not.toHaveAttribute('data-pending')
      // Below largestUnit ('days'), so the first Segment is padded too.
      expect(segment('minutes').textContent).toBe(digits(1, true))
      expect(segment('seconds').textContent).toBe(digits(0, true))
      expect(spoken()).toBe(longForm({ minutes: 1 }))
      expect(valuePart()).toHaveAttribute('datetime', 'PT1M')
    })

    it('starts an autoStart timer after hydration, never on the server', async () => {
      const onValueChange = vi.fn()
      const { container, hydrate } = await renderToString(
        <Basic rootProps={{ autoStart: true, onValueChange }} />,
      )

      expect(container.querySelector('[data-testid="root"]')).toHaveAttribute('data-idle')
      expect(container.querySelector('[data-testid="trigger"]')).toHaveAttribute(
        'aria-label',
        'Start',
      )
      expect(onValueChange).not.toHaveBeenCalled()
      await hydrate()
      await settle()

      expect(status()).toBe('running')
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
    })

    it('formats with en-US on the server and while hydrating, then with the runtime locale', async () => {
      mockRuntimeLocale('de-DE')
      const fields = { hours: 1, minutes: 4, seconds: 59 }
      const { container, hydrate } = await renderToString(
        <Basic rootProps={{ duration: HOUR + 4 * MINUTE + 59 * SECOND }} />,
      )
      const server = container.querySelector<HTMLElement>('[data-testid="value"]')!
      expect(spokenSpan(server).textContent).toBe(longForm(fields, 'en-US'))
      expect(drawnSpan(server).textContent).toBe(digital(fields, { locale: 'en-US' }))

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(spoken()).toBe(longForm(fields, 'de-DE'))
      expect(drawn()).toBe(digital(fields, { locale: 'de-DE' }))
    })

    it('formats a given locale on the server', async () => {
      const fields = { hours: 1, minutes: 4, seconds: 59 }
      const { container } = await renderToString(
        <Basic rootProps={{ locale: 'de-DE', duration: HOUR + 4 * MINUTE + 59 * SECOND }} />,
      )
      const server = container.querySelector<HTMLElement>('[data-testid="value"]')!

      expect(spokenSpan(server).textContent).toBe(longForm(fields, 'de-DE'))
    })

    it.each([
      { name: 'deleted', replacement: undefined },
      {
        name: 'throwing',
        replacement: ThrowingDurationFormat,
      },
    ])('formats the same text with Intl.DurationFormat $name', async ({ replacement }) => {
      const descriptor = Object.getOwnPropertyDescriptor(Intl, 'DurationFormat')
      if (replacement) {
        Object.defineProperty(Intl, 'DurationFormat', {
          configurable: true,
          writable: true,
          value: replacement,
        })
      } else {
        Reflect.deleteProperty(Intl, 'DurationFormat')
      }
      onTestFinished(() => {
        if (descriptor) {
          Object.defineProperty(Intl, 'DurationFormat', descriptor)
        } else {
          Reflect.deleteProperty(Intl, 'DurationFormat')
        }
      })
      const fields = { hours: 1, minutes: 4, seconds: 59 }
      await render(
        <Basic rootProps={{ locale: 'de-DE', duration: HOUR + 4 * MINUTE + 59 * SECOND }} />,
      )

      expect(spoken()).toBe(longForm(fields, 'de-DE'))
      expect(drawn()).toBe(digital(fields, { locale: 'de-DE' }))
    })
  })
})
