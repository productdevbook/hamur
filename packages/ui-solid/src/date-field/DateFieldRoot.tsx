import { merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  DateFieldKind,
  DateFieldLabels,
  DateFieldSegmentRole,
  DateString,
  FieldChangeReason,
  FieldParts,
  FieldRootState,
  TimeGranularity,
} from '@hamur/ui-core'
import { dateFieldPrimitive } from '@hamur/ui-dom/date-field'
import { dateTimeFieldPrimitive } from '@hamur/ui-dom/date-time-field'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import type { PartProps } from '../internals/Element'
import { createSegmentFieldRoot } from './segmentField'

/** The props of the fields' root: the value in the kind's string form. */
export interface DateFieldRootImplProps extends DateFieldRootBaseProps {
  value?: string | null | undefined
  defaultValue?: string | null | undefined
  onValueChange?: ((value: any, eventDetails: DateFieldRootChangeEventDetails) => void) | undefined
  min?: string | undefined
  max?: string | undefined
  isDateUnavailable?: ((date: DateString) => boolean) | undefined
  hourCycle?: 12 | 24 | undefined
  granularity?: TimeGranularity | undefined
  step?: number | undefined
  autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
  /**
   * Whether an element outside the root still counts as inside it when focus moves there. A
   * picker passes its popup, so touched and validate-on-blur wait for focus to leave both.
   * @ignore
   */
  isFocusInside?: ((element: Element | null) => boolean) | undefined
}

const PRIMITIVES = {
  date: dateFieldPrimitive,
  time: timeFieldPrimitive,
  datetime: dateTimeFieldPrimitive,
  month: monthFieldPrimitive,
  year: yearFieldPrimitive,
}

/** The predicate prop of a kind's Root, which `isDateUnavailable` stands for (none for a time). */
const PREDICATES: Record<Exclude<DateFieldKind, 'duration'>, string | undefined> = {
  date: 'isDateUnavailable',
  time: undefined,
  datetime: 'isDateUnavailable',
  month: 'isMonthUnavailable',
  year: 'isYearUnavailable',
}

/** The Root of a kind's field: a picker's Control and a range's Inputs render it. */
export function DateFieldRootImpl(props: DateFieldRootImplProps, anyKind: DateFieldKind) {
  const kind = anyKind as Exclude<DateFieldKind, 'duration'>
  const predicate = PREDICATES[kind]
  const other = omit(props, 'isDateUnavailable')
  return createSegmentFieldRoot(PRIMITIVES[kind])(
    (predicate
      ? merge(other, {
          get [predicate]() {
            return props.isDateUnavailable
          },
        })
      : other) as never,
  )
}

/**
 * Groups all parts of a field that edits a date in segments (month, day, year in the locale's
 * order). Values are ISO 8601 strings such as `'2026-11-07'`. `onValueChange` is called only with
 * a complete, real date, or `null`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export function DateFieldRoot(props: DateFieldRootProps) {
  return createSegmentFieldRoot(dateFieldPrimitive)(props as never)
}

export interface DateFieldRootState extends FieldRootState {
  /** Whether the user should be unable to change the value. */
  readOnly: boolean
  /** Whether the user must fill in the field before submitting a form. */
  required: boolean
  /** Whether no segment has a value. */
  empty: boolean
  /** Whether some segments have a value and others do not. */
  incomplete: boolean
}

export type DateFieldRootChangeEventReason = FieldChangeReason
export type DateFieldRootChangeEventDetails = CoreChangeEventDetails<DateFieldRootChangeEventReason>

/** The segments' numbers: what the user has typed so far. `hour` is the number the segment shows. */
export type DateFieldParts = FieldParts

/** The props the three fields share. The value types differ and are added by each Root. */
export interface DateFieldRootBaseProps
  extends
    PartProps<DateFieldRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value' | 'id'
    > {
  id?: string | undefined
  /**
   * Event handler called when the segments change while no complete value exists, with the
   * numbers of every segment (`null` for an empty one).
   */
  onIncompleteChange?:
    | ((parts: DateFieldParts, eventDetails: DateFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * The BCP 47 locale of the segment order, literals, digits and day periods. It is not read from
   * the browser, so a server render and the client agree.
   * @default 'en-US'
   */
  locale?: string | undefined
  /** Whether the day, month and hour show a leading zero. The locale's own pattern by default. */
  forceLeadingZeros?: boolean | undefined
  /**
   * The value an empty segment takes on its first Up or Down press. Without it, a date is today
   * (read when the key is pressed) and a time is midnight.
   */
  placeholderValue?: string | undefined
  /** The date of today (`'2026-11-07'`), for the starting point of an empty date segment. */
  today?: DateString | undefined
  /** The time zone that decides what today is, when `today` is not given. */
  timeZone?: string | undefined
  /**
   * Whether focus moves to the next segment when the typed number cannot get another digit.
   * Turn it off if moving focus unasked would surprise your users.
   * @default true
   */
  autoAdvance?: boolean | undefined
  /**
   * The role of the segments. `'textbox'` drops the spinbutton value attributes.
   * @default 'spinbutton'
   */
  segmentRole?: DateFieldSegmentRole | undefined
  /** The texts the field adds: the segment names, the text of an empty segment, the Clear label. */
  labels?: Partial<DateFieldLabels> | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must fill in the field before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the field is invalid. The segments get `aria-invalid`.
   * @default false
   */
  invalid?: boolean | undefined
  /** Identifies the field when a form is submitted. The native value is the ISO form of the field. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | ((input: HTMLInputElement | null) => unknown)
    | { current: HTMLInputElement | null }
    | null
    | undefined
}

export interface DateFieldRootProps extends DateFieldRootBaseProps {
  /** The date, `null` for none. Use when controlled. */
  value?: DateString | null | undefined
  /** The date when initially rendered. Use when uncontrolled. */
  defaultValue?: DateString | null | undefined
  /**
   * Event handler called when the date changes: a complete, real date, or `null` when a complete
   * field loses a segment or is cleared. Never called with a partial value; use
   * `onIncompleteChange` for that.
   */
  onValueChange?:
    | ((value: DateString | null, eventDetails: DateFieldRootChangeEventDetails) => void)
    | undefined
  /** The earliest valid date (`'2026-01-01'`). A date before it is invalid; typing is not blocked. */
  min?: DateString | undefined
  /** The latest valid date. A date after it is invalid; typing is not blocked. */
  max?: DateString | undefined
  /** Whether a date cannot be chosen. A date for which it returns `true` is invalid. */
  isDateUnavailable?: ((date: DateString) => boolean) | undefined
  /** The native `step` of the date in days. */
  step?: number | undefined
  /**
   * `'bday'` gives the segments the `bday-day`, `bday-month` and `bday-year` autocomplete tokens.
   * @default 'off'
   */
  autoComplete?: 'off' | 'bday' | undefined
}

export namespace DateFieldRoot {
  export type State = DateFieldRootState
  export type Props = DateFieldRootProps
  export type ChangeEventReason = DateFieldRootChangeEventReason
  export type ChangeEventDetails = DateFieldRootChangeEventDetails
}
