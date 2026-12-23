/**
 * The divergences of DateField, DateTimeField, TimeField, DurationField, MonthField and YearField
 * (BN-706, the date components: the fields lane), by the reasons of `divergences.ts`. A name is a fragment of
 * the full test name.
 */

/** The server side is the web column of `scripts/ui/ssr-html/ssr-html.ts` (`serverRendering`). */
const serverRendering = [
  '<DateField /> > server rendering > renders the placeholders and the value on the server',
  '<DurationField /> > server rendering > renders the value on the server and hydrates to the same segments',
  '<MonthField /> > server > hydrates with no mismatch and steps the month afterwards',
  '<MonthField /> > server > renders the segments and the hidden input with a value',
  '<YearField /> > server > hydrates with no mismatch and steps the year afterwards',
  '<YearField /> > server > renders the segment and the hidden input with a value',
]

/** An Input's segments are markup, or the ones it renders in the locale's order (`noChildrenFunction`). */
const noChildrenFunction = [
  '<DateField /> > Input children > renders the markup a children function returns, in its order',
]

/** A `value` the app does not write back still changes (`noControlledMode`). */
const noControlledMode = [
  '<DateField /> > value > keeps a controlled value that does not change and restores its segments',
  '<MonthField /> > values > follows a controlled value',
  '<SaveBar /> baseline of a Form > leaves a controlled value to the app, before a save and after it',
]

/**
 * The root is form-associated with no hidden input (`noHiddenInput`): the tests that read its
 * type, name, value, `min`, `max`, `step`, `required`, `disabled` or validity, or focus it.
 */
const noHiddenInput = [
  '<DateField /> > form > makes a required empty field fail valueMissing',
  '<DateField /> > form > moves focus from the hidden input to the first empty segment',
  '<DateField /> > form > renders a hidden native date input with name, required, min and max',
  '<DateField /> > form > sets the incomplete message as custom validity while partial, and clears it once complete',
  '<DateField /> > form > translates the incomplete message with labels.incomplete',
  '<DateField /> > min, max and unavailable dates > marks a value after max invalid',
  '<DateField /> > min, max and unavailable dates > marks a value before min invalid without blocking it',
  '<DateField /> > readOnly, disabled, required > disables every segment and the Clear button',
  '<DateField /> > value > changes the segments when onValueChange does not cancel (the sibling)',
  '<DateField /> > value > restores the segments when onValueChange cancels',
  '<DateTimeField /> > accepts the HTML space separator as a value',
  '<DateTimeField /> > hides the seconds by default and drops them from the value',
  '<DateTimeField /> > renders a hidden datetime-local input and submits the canonical value',
  '<DurationField /> > form > has a validity message for ',
  '<DurationField /> > form > is missing while required and empty',
  '<DurationField /> > form > renders a hidden text input without native bounds',
  '<MonthField /> > forms > fails valueMissing while required and empty',
  '<MonthField /> > markup > renders a hidden input type="month" with the name',
  '<MonthField /> > values > marks a value outside min and max invalid without blocking it',
  '<MonthField /> > values > warns for a full date and reads it as empty',
  '<TimeField /> > form > renders a hidden native time input',
  '<TimeField /> > granularity and step > accepts every HTML time form as a value and shows one canonical form',
  '<TimeField /> > granularity and step > hides the seconds by default',
  '<TimeField /> > granularity and step > moves the minute by 15 with step={900}',
  '<TimeField /> > granularity and step > shows only the hour with granularity="hour"',
  '<TimeField /> > granularity and step > shows the seconds with granularity="second" and reports them',
  '<TimeField /> > granularity and step > shows the seconds with step={30}',
  '<TimeField /> > hour cycle > forceLeadingZeros=',
  '<TimeField /> > min and max > marks a time before min invalid',
  '<TimeField /> > min and max > wraps across midnight with min 22:00 and max 06:00',
  '<YearField /> > forms > fails the native rangeOverflow after max',
  '<YearField /> > forms > fails valueMissing while required and empty',
  '<YearField /> > markup > renders a hidden input type="number" with step="1"',
]

export const fieldsDivergences: string[] = [
  ...serverRendering,
  ...noChildrenFunction,
  ...noControlledMode,
  ...noHiddenInput,
]

export const fieldsBrowserDivergences: string[] = []

/** Failures of a jsdom run only: the development warnings run only there (`noControlledMode`). */
export const fieldsJsdomDivergences: string[] = [
  '<MonthField /> > warnings > warns for value without onValueChange',
  '<YearField /> > warnings > warns for value without onValueChange',
]
