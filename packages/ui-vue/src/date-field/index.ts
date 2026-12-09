import type { ChangeEventDetails, FieldParts, FieldRootState, FieldSegment } from '@hamur/ui-core'
import { segmentParts } from '../segment-field'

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

export interface DateFieldInputState {
  /** Whether focus is inside the field. */
  focused: boolean
  /** Whether the field is invalid. */
  invalid: boolean
}

export interface DateFieldSegmentState {
  /** The kind of segment. */
  type: FieldSegment['type']
  /** Whether the segment is empty and shows its placeholder. */
  placeholder: boolean
  /** Whether the segment has focus. */
  focused: boolean
  /** Whether the field is invalid. */
  invalid: boolean
  /** Whether the field is disabled. */
  disabled: boolean
  /** Whether the field is read-only. */
  readOnly: boolean
}

export interface DateFieldClearState {
  /** Whether no segment has a value. */
  empty: boolean
  /** Whether the field is disabled. */
  disabled: boolean
}

export type DateFieldRootChangeEventDetails = ChangeEventDetails
/** The segments' numbers: what the user has typed so far. `hour` is the number the segment shows. */
export type DateFieldParts = FieldParts

export const DateFieldRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  empty: 'data-empty',
  filled: 'data-filled',
  incomplete: 'data-incomplete',
  focused: 'data-focused',
  invalid: 'data-invalid',
} as const

/**
 * Groups all parts of a field that edits a date in segments (month, day, year in the locale's
 * order). Values are ISO 8601 strings such as `'2026-11-07'`; `valueChange` is emitted only with a
 * complete, real date, or `null`. Renders a `<div>` element.
 */
export const DateFieldRoot = segmentParts.Root

/**
 * The visual control: it wraps the segments. The default slot is called with `{ segments }`,
 * since their order depends on the locale; without one it renders every segment.
 * Renders a `<div>` element.
 */
export const DateFieldInput = segmentParts.Input

/**
 * One segment of the value. An editable segment (year, month, day, hour, minute, second,
 * millisecond, day period) is a real `<input>` with the spinbutton role; a literal (`/`, `:`)
 * is a `<span>` hidden from assistive technology.
 * Renders an `<input>` element, or a `<span>` for a literal.
 */
export const DateFieldSegment = segmentParts.Segment

/**
 * Clears the whole value, including a partly typed one. It is out of the tab order: Backspace
 * clears a segment from the keyboard.
 * Renders a `<button>` element.
 */
export const DateFieldClear = segmentParts.Clear

export const DateField = {
  Root: DateFieldRoot,
  Input: DateFieldInput,
  Segment: DateFieldSegment,
  Clear: DateFieldClear,
}
