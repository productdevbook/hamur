import * as React from 'react'
import * as TimerModule from '@base-ui/react/timer'
import { afterEach, beforeEach, onTestFinished, vi } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { firePageShow, setPageHidden } from '../neutral/visibility'

/**
 * Shared by the Timer suite. Upstream has no timer: decision 59 (`docs/design/log/timer.md`: the
 * 73 rows, the API and the neutral suite plan) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `Timer`, and the suite skips (`ported`) instead of failing to link.
 *
 * Elements are found by `data-testid`: `root`, `label`, `value`, `trigger` (the toggle), `reset`,
 * `start`, `pause`, `resume`, `add`, `action-<action>` (`Every`), `segment-<unit>`,
 * `segment-label-<unit>`, `separator-<n>`; `Two` suffixes the second Root's with `-2`. The status
 * region is the Root's last element child.
 */
export const Timer = TimerModule.Timer
export const ported = Timer != null

export type TimerUnit = 'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds'
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed'
export type TimerAction = 'toggle' | 'start' | 'pause' | 'resume' | 'reset' | 'restart' | 'add'

export interface TimerValue {
  elapsed: number
  startedAt: number | null
}

export interface TimerTime {
  total: number
  negative: boolean
  weeks: number
  days: number
  hours: number
  minutes: number
  seconds: number
  milliseconds: number
}

export interface TimerRootActions {
  start(): void
  pause(): void
  resume(): void
  toggle(): void
  reset(): void
  restart(): void
  add(amount: number): void
  getTime(): TimerTime
  getValue(): TimerValue
}

export type ActionsRef = { current: TimerRootActions | null }

/** The wall clock every faked test starts at: 2026-11-10T12:00:00Z. */
export const T0 = Date.UTC(2026, 10, 10, 12, 0, 0)
export const DURATION = 300000
export const SECOND = 1000
export const MINUTE = 60000
export const HOUR = 3600000
export const DAY = 86400000

export const STATUSES: TimerStatus[] = ['idle', 'running', 'paused', 'completed']
export const ACTIONS: TimerAction[] = [
  'toggle',
  'start',
  'pause',
  'resume',
  'reset',
  'restart',
  'add',
]

/**
 * Fakes the timeouts, the animation frames and `Date` (the plan's F), starting the wall clock at
 * `T0`; `vi.setSystemTime` then moves the wall clock without firing a timer. `frames: false` keeps
 * the browser's real frames, for the tests that need its focus fixup.
 */
export function useTimerClock(options: { frames?: boolean } = {}) {
  const { frames = true } = options
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'Date',
        ...(frames ? (['requestAnimationFrame', 'cancelAnimationFrame'] as const) : []),
      ],
      now: T0,
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })
}

export interface TriggerSpec {
  action: TimerAction
  testId: string
  /** The Trigger's text; an icon without text when absent. */
  text?: string
  props?: Record<string, any>
}

export interface TimerProps {
  rootProps?: Record<string, any>
  labelProps?: Record<string, any>
  valueProps?: Record<string, any>
  triggers?: TriggerSpec[]
  /** Renders a Segment, a SegmentLabel and a Separator per unit inside the Value. */
  segments?: TimerUnit[]
  segmentProps?: Record<string, any>
  segmentLabelProps?: Record<string, any>
  separatorProps?: Record<string, any>
  noLabel?: boolean
  /** Suffixes every `data-testid`, for `Two`. */
  suffix?: string
}

function Icon(props: { testId: string }) {
  return (
    <svg data-testid={`icon-${props.testId}`} viewBox="0 0 10 10">
      <path d="M0 0L10 10" />
    </svg>
  )
}

const TOGGLE_AND_RESET: TriggerSpec[] = [
  { action: 'toggle', testId: 'trigger' },
  { action: 'reset', testId: 'reset' },
]

/** The parts of a Timer with the Root's props as given: no `duration` is added. */
export function TimerFixture(props: TimerProps) {
  const suffix = props.suffix ?? ''
  const triggers = props.triggers ?? TOGGLE_AND_RESET
  const units = props.segments
  return (
    <Timer.Root data-testid={`root${suffix}`} {...props.rootProps}>
      {props.noLabel ? null : (
        <Timer.Label data-testid={`label${suffix}`} {...props.labelProps}>
          Time left to answer
        </Timer.Label>
      )}
      {units ? (
        <Timer.Value data-testid={`value${suffix}`} {...props.valueProps}>
          {units.map((unit, index) => (
            <React.Fragment key={unit}>
              {index > 0 ? (
                <Timer.Separator
                  data-testid={`separator-${index - 1}${suffix}`}
                  {...props.separatorProps}
                />
              ) : null}
              <Timer.Segment
                unit={unit}
                data-testid={`segment-${unit}${suffix}`}
                {...props.segmentProps}
              />
              <Timer.SegmentLabel
                unit={unit}
                data-testid={`segment-label-${unit}${suffix}`}
                {...props.segmentLabelProps}
              />
            </React.Fragment>
          ))}
        </Timer.Value>
      ) : (
        <Timer.Value data-testid={`value${suffix}`} {...props.valueProps} />
      )}
      {triggers.map((spec) => (
        <Timer.Trigger
          key={spec.testId}
          action={spec.action}
          data-testid={`${spec.testId}${suffix}`}
          {...spec.props}
        >
          {spec.text ?? <Icon testId={`${spec.testId}${suffix}`} />}
        </Timer.Trigger>
      ))}
    </Timer.Root>
  )
}

/**
 * `duration` 300000, the Label "Time left to answer", a Value, an icon-only toggle Trigger
 * (`trigger`) and an icon-only reset Trigger (`reset`).
 */
export function Basic(props: TimerProps) {
  return <TimerFixture {...props} rootProps={{ duration: DURATION, ...props.rootProps }} />
}

/** Icon-only start, pause and resume Triggers in place of the toggle. */
export function Separate(props: TimerProps) {
  return (
    <Basic
      triggers={[
        { action: 'start', testId: 'start' },
        { action: 'pause', testId: 'pause' },
        { action: 'resume', testId: 'resume' },
      ]}
      {...props}
    />
  )
}

/** One icon-only Trigger per action, `action-<action>`; the add Trigger's `amount` is the default. */
export function Every(props: TimerProps) {
  return (
    <Basic
      triggers={ACTIONS.map((action) => ({ action, testId: `action-${action}` }))}
      {...props}
    />
  )
}

/** Days, hours, minutes and seconds Segments with SegmentLabels and Separators. */
export function SegmentsFixture(props: TimerProps) {
  return <Basic segments={['days', 'hours', 'minutes', 'seconds']} {...props} />
}

/** A stopwatch without a limit. */
export function Stopwatch(props: TimerProps) {
  return <TimerFixture {...props} rootProps={{ mode: 'stopwatch', ...props.rootProps }} />
}

/** A stopwatch with `duration` 10000. */
export function StopwatchLimit(props: TimerProps) {
  return <Stopwatch {...props} rootProps={{ duration: 10000, ...props.rootProps }} />
}

/** A countdown to the instant `T0 + offset`. */
export function Target(props: TimerProps & { offset?: number }) {
  const { offset = MINUTE, ...rest } = props
  return <TimerFixture {...rest} rootProps={{ target: T0 + offset, ...rest.rootProps }} />
}

/**
 * `value` from the parent's state, `initial` at first. "Set value" (`set-value`) sets it to
 * `next()`. `frozen`: the app never stores what `onValueChange` reports.
 */
export function Controlled(
  props: TimerProps & {
    initial?: TimerValue
    next?: () => TimerValue
    frozen?: boolean
    onValueChange?: (value: TimerValue, details: any) => void
  },
) {
  const { initial, next, frozen, onValueChange, ...rest } = props
  const [value, setValue] = React.useState<TimerValue>(initial ?? { elapsed: 0, startedAt: null })
  return (
    <div>
      <button type="button" data-testid="set-value" onClick={() => next && setValue(next())}>
        Set value
      </button>
      <Basic
        {...rest}
        rootProps={{
          value,
          onValueChange: (nextValue: TimerValue, details: any) => {
            onValueChange?.(nextValue, details)
            if (!frozen) {
              setValue(nextValue)
            }
          },
          ...rest.rootProps,
        }}
      />
    </div>
  )
}

export function Overtime(props: TimerProps) {
  return <Basic {...props} rootProps={{ overtime: true, ...props.rootProps }} />
}

/** `announce` `[60000, 10000]`. */
export function Milestones(props: TimerProps) {
  return <Basic {...props} rootProps={{ announce: [MINUTE, 10000], ...props.rootProps }} />
}

/** `interval` 100. */
export function Fast(props: TimerProps) {
  return <Basic {...props} rootProps={{ interval: 100, ...props.rootProps }} />
}

/** `interval` 60000. */
export function Coarse(props: TimerProps) {
  return <Basic {...props} rootProps={{ interval: MINUTE, ...props.rootProps }} />
}

/** `largestUnit` `'hours'`, `duration` 180000000 (50 hours). */
export function Hours(props: TimerProps) {
  return (
    <TimerFixture
      {...props}
      rootProps={{ largestUnit: 'hours', duration: 50 * HOUR, ...props.rootProps }}
    />
  )
}

/** A toggle and an icon-only add Trigger (`add`) with `amount` 30000. */
export function Add(props: TimerProps) {
  return (
    <Basic
      triggers={[
        { action: 'toggle', testId: 'trigger' },
        { action: 'add', testId: 'add', props: { amount: 30000 } },
      ]}
      {...props}
    />
  )
}

/** A `now` the test drives. */
export function Clock(props: TimerProps & { now: () => number }) {
  const { now, ...rest } = props
  return <Basic {...rest} rootProps={{ now, ...rest.rootProps }} />
}

export function Actions(props: TimerProps & { actionsRef: ActionsRef }) {
  const { actionsRef, ...rest } = props
  return <Every {...rest} rootProps={{ actionsRef, ...rest.rootProps }} />
}

export function Disabled(props: TimerProps) {
  return <Every {...props} rootProps={{ disabled: true, ...props.rootProps }} />
}

/** `labels={{ completed: '' }}`: completion is not announced. */
export function Silent(props: TimerProps) {
  return <Basic {...props} rootProps={{ labels: { completed: '' }, ...props.rootProps }} />
}

/** Two Roots: `duration` 300000 without a suffix, 10000 with `-2`. */
export function Two(props: { first?: Record<string, any>; second?: Record<string, any> }) {
  return (
    <div>
      <Basic rootProps={props.first} />
      <Basic suffix="-2" rootProps={{ duration: 10000, ...props.second }} />
    </div>
  )
}

export const root = (suffix = '') => screen.getByTestId(`root${suffix}`)
export const label = (suffix = '') => screen.getByTestId(`label${suffix}`)
export const valuePart = (suffix = '') => screen.getByTestId(`value${suffix}`)
export const trigger = (suffix = '') => screen.getByTestId(`trigger${suffix}`) as HTMLButtonElement
export const byTestId = (testId: string) => screen.getByTestId(testId)
export const actionTrigger = (action: TimerAction) =>
  screen.getByTestId(`action-${action}`) as HTMLButtonElement
export const segment = (unit: TimerUnit) => screen.getByTestId(`segment-${unit}`)
export const segmentLabel = (unit: TimerUnit) => screen.getByTestId(`segment-label-${unit}`)

/** The Value's `aria-hidden` span: the drawn text. */
export const drawnSpan = (value: HTMLElement = valuePart()) =>
  value.querySelector(':scope > [aria-hidden="true"]') as HTMLElement
/** The Value's other span: the visually hidden long form. */
export const spokenSpan = (value: HTMLElement = valuePart()) =>
  value.querySelector(':scope > span:not([aria-hidden])') as HTMLElement
export const drawn = (suffix = '') => drawnSpan(valuePart(suffix)).textContent
export const spoken = (suffix = '') => spokenSpan(valuePart(suffix)).textContent

/** The status region: the Root's last element child. */
export const region = (suffix = '') => root(suffix).lastElementChild as HTMLElement
/** The region's text without the marker a repeated message gets. */
export const announced = (suffix = '') => (region(suffix).textContent ?? '').replace(/⁠/g, '')

export function statusAttributes(element: Element) {
  return element
    .getAttributeNames()
    .filter((name) => STATUSES.some((status) => name === `data-${status}`))
}

/** The status the Root's data attribute shows. */
export const status = (suffix = '') => statusAttributes(root(suffix))[0]?.slice(5)

export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1].reason)
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])

/**
 * Records the messages written into `element`: the text each mutation adds, without the repeat
 * marker. A cleared region adds nothing; the same text written again is a second message.
 */
export function watchRegion(element: HTMLElement) {
  const messages: string[] = []
  const collect = (records: MutationRecord[]) => {
    for (const record of records) {
      const text =
        record.type === 'characterData'
          ? (record.target.textContent ?? '')
          : Array.from(record.addedNodes)
              .map((node) => node.textContent ?? '')
              .join('')
      if (text.replace(/⁠/g, '') !== '') {
        messages.push(text.replace(/⁠/g, ''))
      }
    }
  }
  const observer = new MutationObserver(collect)
  observer.observe(element, { childList: true, characterData: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return () => {
    collect(observer.takeRecords())
    return messages.slice()
  }
}

/** A script click, with the framework's update inside the same `act`. */
export async function press(target: HTMLElement) {
  await act(async () => {
    await fireEvent.click(target)
  })
}

/** Advances the fake timers (and the faked wall clock with them) and lets the framework update. */
export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

/** Fires the next pending fake timer, moving the clock to its time. */
export async function nextTimer() {
  await act(async () => {
    await vi.advanceTimersToNextTimerAsync()
  })
}

/** Moves the wall clock by `delta` without firing a timer, as a user changing the system time. */
export function moveWallClock(delta: number) {
  vi.setSystemTime(Date.now() + delta)
}

/** Runs `run` (an `actionsRef` call) and lets the framework update. */
export async function perform(run: () => void) {
  await act(async () => {
    run()
  })
}

/** Lets pending promises and the framework's update finish. */
export async function settle() {
  await act(async () => {
    for (let index = 0; index < 5; index += 1) {
      await Promise.resolve()
    }
  })
}

/** A window `focus`, as when the user returns to the tab. */
export async function fireWindowFocus() {
  await act(async () => {
    window.dispatchEvent(new FocusEvent('focus'))
  })
}

// The expected texts, derived with the `Intl` options of rows 5, 12, 31 and 35; `locale`
// `undefined` is the runtime's.

const UNIT_NAME: Record<TimerUnit, string> = {
  weeks: 'week',
  days: 'day',
  hours: 'hour',
  minutes: 'minute',
  seconds: 'second',
  milliseconds: 'millisecond',
}

export type Fields = Partial<Record<TimerUnit, number>>

const unitFormat = (unit: TimerUnit, display: 'long' | 'short' | 'narrow', locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'unit', unit: UNIT_NAME[unit], unitDisplay: display })

/** "1 hour, 4 minutes, 59 seconds": every field given, in order, joined as a unit list. */
export function longForm(fields: Fields, locale?: string) {
  const words = (Object.entries(fields) as Array<[TimerUnit, number]>).map(([unit, value]) =>
    unitFormat(unit, 'long', locale).format(value),
  )
  return new Intl.ListFormat(locale, { type: 'unit', style: 'long' }).format(words)
}

/** The unit's word for `value`: "minute", "minutes". */
export function unitWord(
  unit: TimerUnit,
  value: number,
  display: 'long' | 'short' | 'narrow' = 'long',
  locale?: string,
) {
  return unitFormat(unit, display, locale)
    .formatToParts(value)
    .filter((part) => part.type === 'unit')
    .map((part) => part.value)
    .join('')
}

/** The literal between hours, minutes and seconds in the locale's time format. */
export function timeSeparator(locale?: string) {
  return (
    new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
      timeZone: 'UTC',
    })
      .formatToParts(0)
      .find((part) => part.type === 'literal')?.value ?? ':'
  )
}

/** A number in the locale's digits, 2-digit when `pad`, with `fraction` fractional digits. */
export function digits(value: number, pad: boolean, locale?: string, fraction = 0) {
  return new Intl.NumberFormat(locale, {
    minimumIntegerDigits: pad ? 2 : 1,
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
    useGrouping: false,
  }).format(value)
}

export function minusSign(locale?: string) {
  return (
    new Intl.NumberFormat(locale).formatToParts(-1).find((part) => part.type === 'minusSign')
      ?.value ?? '-'
  )
}

/**
 * The drawn text of row 31 for the fields in order: weeks and days in short unit words, then the
 * clock fields, the first unpadded, joined by the time separator; `fraction` digits on the seconds.
 */
export function digital(
  fields: Fields,
  options: { locale?: string; fraction?: number; negative?: boolean } = {},
) {
  const { locale, fraction = 0, negative = false } = options
  const entries = Object.entries(fields) as Array<[TimerUnit, number]>
  const words = entries
    .filter(([unit]) => unit === 'weeks' || unit === 'days')
    .map(([unit, value]) => unitFormat(unit, 'short', locale).format(value))
  const clock = entries
    .filter(([unit]) => unit !== 'weeks' && unit !== 'days')
    .map(([unit, value], index) =>
      digits(value, index > 0, locale, unit === 'seconds' ? fraction : 0),
    )
    .join(timeSeparator(locale))
  const text = words.length
    ? new Intl.ListFormat(locale, { type: 'unit', style: 'short' }).format([...words, clock])
    : clock
  return negative ? `${minusSign(locale)}${text}` : text
}
