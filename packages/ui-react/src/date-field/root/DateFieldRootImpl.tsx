'use client'
import * as React from 'react'
import type {
  DateFieldKind,
  DateFieldLabels,
  DateFieldSegmentRole,
  DateString,
  FieldChangeReason,
  FieldParts,
  TimeGranularity,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { dateFieldPrimitive } from '@hamur/ui-dom/date-field'
import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { dateTimeFieldPrimitive } from '@hamur/ui-dom/date-time-field'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import { createSegmentFieldRoot } from '../../internals/segment-field/segmentField'

export interface DateFieldRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the value.
   */
  readOnly: boolean
  /**
   * Whether the user must fill in the field before submitting a form.
   */
  required: boolean
  /**
   * Whether no segment has a value.
   */
  empty: boolean
  /**
   * Whether some segments have a value and others do not.
   */
  incomplete: boolean
}

export type DateFieldRootChangeEventReason = FieldChangeReason

export type DateFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<DateFieldRootChangeEventReason>

/** The segments' numbers: what the user has typed so far. `hour` is the number the segment shows. */
export type DateFieldParts = FieldParts

/** The props the three fields share. The value types differ and are added by each Root. */
export interface DateFieldRootBaseProps extends Omit<
  BaseUIComponentProps<'div', DateFieldRootState>,
  'value' | 'defaultValue'
> {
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
  /**
   * Whether the day, month and hour show a leading zero. The locale's own pattern by default.
   */
  forceLeadingZeros?: boolean | undefined
  /**
   * The value an empty segment takes on its first Up or Down press. Without it, a date is today
   * (read when the key is pressed) and a time is midnight.
   */
  placeholderValue?: string | undefined
  /**
   * The date of today (`'2026-11-07'`), for the starting point of an empty date segment.
   */
  today?: DateString | undefined
  /**
   * The time zone that decides what today is, when `today` is not given.
   */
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
  /**
   * The texts the field adds: the segment names, the text of an empty segment, the Clear label.
   */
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
  /**
   * Identifies the field when a form is submitted. The native value is the ISO form of the field.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * A ref to access the first segment.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

/** The props of the three fields' impl: the kind and the value in the kind's string form. */
export interface DateFieldRootImplProps extends DateFieldRootBaseProps {
  kind: Exclude<DateFieldKind, 'duration'>
  value?: string | null | undefined
  defaultValue?: string | null | undefined
  onValueChange?: ((value: any, eventDetails: DateFieldRootChangeEventDetails) => void) | undefined
  min?: string | undefined
  max?: string | undefined
  isDateUnavailable?: ((date: DateString) => boolean) | undefined
  hourCycle?: 12 | 24 | undefined
  granularity?: TimeGranularity | undefined
  step?: number | undefined
  autoComplete?: 'off' | 'bday' | undefined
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
export function DateFieldRootImpl(componentProps: DateFieldRootImplProps): React.JSX.Element {
  const { kind, isDateUnavailable, ...other } = componentProps
  const Root = createSegmentFieldRoot(PRIMITIVES[kind])
  const predicate = PREDICATES[kind]
  return <Root {...other} {...(predicate && { [predicate]: isDateUnavailable })} />
}
