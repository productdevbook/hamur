/**
 * The divergences of Calendar, RangeCalendar, MonthCalendar, MonthRangeCalendar, YearCalendar,
 * YearRangeCalendar, WeekCalendar, CalendarHeatmap and AvailabilityGrid (BN-706, the calendars
 * lane), by the reasons of `divergences.ts`. A name is a fragment of the full test name.
 */

/** The adapter has no `renderToString` of a tree (`serverRendering`); the server side is the web column of `scripts/ui/ssr-html/ssr-html.ts`. */
const serverRendering = [
  '<MonthCalendar /> > server > ',
  '<MonthRangeCalendar /> > server > ',
  '<YearCalendar /> > server > ',
  '<YearRangeCalendar /> > server > ',
  '<WeekCalendar /> > server > ',
  '<WeekCalendar /> > today > renders no current week on the server without today',
  'CalendarHeatmap > server render > renders the weeks of a given range and writes no reference to an absent element',
  'CalendarHeatmap > server render > renders no weeks on the server without an end or today',
  '<AvailabilityGrid /> > server rendering > ',
]

/**
 * The element is the part's custom element (`customElementRef`): a Heading is
 * `<hamur-calendar-heading role="heading">`, not an `h2`, a Day, Month or Year is its element, not a
 * `span`, and a row of a grid is inside its part's element, `<hamur-calendar-grid-row>` around the
 * `<tr>`, not straight inside the `<thead>` or `<tbody>`.
 */
const customElementRef = [
  '<Calendar /> > roles and ARIA > C-ARIA-1: renders a grid of rows that hold only gridcells and columnheaders',
  '<Calendar /> > roles and ARIA > C-ARIA-2: names the grid with its Heading, which is a polite atomic live region (C-STAT-1)',
  '<Calendar /> > roles and ARIA > C-ARIA-5: makes the gridcell the focus holder with a presentational Day inside',
  '<MonthCalendar /> > markup > shows the short standalone month name in Month',
  '<YearCalendar /> > markup > shows the year in Year',
  '<WeekCalendar /> > markup > gives no day cell a tabindex or aria-selected and keeps the Day free of roles',
  '<WeekCalendar /> > markup > renders a table grid labelled by the Heading, with the month as its aria-label and no aria-multiselectable',
  '<AvailabilityGrid /> > markup > renders a div holding a table with the grid role, its rows and headers',
]

/** A control has no hidden input (`noHiddenInput`): the tests read the date, month or number input, its `name`, `value`, bounds or validity. */
const noHiddenInput = [
  '<Calendar /> > forms > C-VAL-3: submits the date under the name from a visually hidden date input',
  '<RangeCalendar /> > forms > C-VAL-3: submits name-start and name-end from two date inputs',
  '<MonthCalendar /> > forms > fails valueMissing while required and empty',
  '<MonthCalendar /> > forms > renders a hidden input type="month" with name, value, min and max',
  '<MonthCalendar /> > forms > sets the outOfRange custom validity where the month input reads as text, and clears it inside the range',
  '<MonthCalendar /> > forms > submits one entry per month with multiple and keeps a nameless validation input',
  '<MonthRangeCalendar /> > forms > submits name-start and name-end from two month inputs',
  '<YearCalendar /> > forms > fails valueMissing while required and empty',
  '<YearCalendar /> > forms > renders a hidden input type="number" with step, min, max, name and value',
  '<YearRangeCalendar /> > forms > submits name-start and name-end from two number inputs',
  '<WeekCalendar /> > forms > renders a hidden date input with the name, the first day and the bounds as given',
  "<WeekCalendar /> > forms > restores defaultValue's first day on reset",
  '<WeekCalendar /> > value > reads defaultValue="2026-11-11" as its week’s first day under en-US',
  '<WeekCalendar /> > value > reads defaultValue="2026-11-11" as its week’s first day under weekRule="iso"',
]

/** A controlled key's attribute is its value from then on (`noControlledMode`): a `value` the app does not write back still changes. */
const noControlledMode = [
  '<Calendar /> > prop: value / defaultValue > keeps a controlled value until the prop changes',
  '<Calendar /> > prop: multiple > keeps a controlled list until the prop changes',
  '<RangeCalendar /> > selecting a range > keeps a controlled value until the prop changes',
  '<MonthCalendar /> > values > follows a controlled value',
  '<YearCalendar /> > values > follows a controlled value',
  '<AvailabilityGrid /> > value > stays at a controlled value the app does not change',
]

/** An absent part keeps its element, `hidden` (`absentPartKeepsElement`): a Field's Error before the calendar is validated, the MonthGrid while the year view shows. */
const absentPartKeepsElement = [
  '<Calendar /> > Field integration > reports a required Field without a date as invalid on submit and clears it once chosen',
  '<WeekCalendar /> > forms > blocks an empty required submit and shows the valueMissing error until a week is chosen',
  '<MonthCalendar /> > year view > shows the year view with the ViewTrigger named "{year}, choose year"',
]

/** `disabled` is the root's own option attribute (`disabledIsOption`), so the test finds a `[disabled]` that is not an input. */
const disabledIsOption = [
  '<Calendar /> > unavailable and disabled days > C-ARIA-12: marks the grid and every cell aria-disabled and removes the tab stop when disabled',
]

/** The test writes the grid's rows in a children function, which the web grid has none of (`noChildrenFunction`): it renders its own rows, with no test id or wrong row value. */
const noChildrenFunction = [
  '<WeekCalendar /> > markup > renders the week number header and seven weekday headers from Sunday',
  '<WeekCalendar /> > value > warns once for a Row whose value is not a week start, and the row cannot be chosen',
  '<WeekCalendar /> > accessible name > warns once for a WeekNumber outside a Row',
  // The Caption is in the Grid's children function; the web Grid renders its rows itself.
  'CalendarHeatmap > markup > names the grid by its Caption while one is rendered',
  '<AvailabilityGrid /> > roles and names > is named by its Caption in place of the label',
]

export const calendarsDivergences = [
  ...serverRendering,
  ...customElementRef,
  ...noHiddenInput,
  ...noControlledMode,
  ...absentPartKeepsElement,
  ...disabledIsOption,
  ...noChildrenFunction,
]

/** Failures of a jsdom run only: the development warnings run only there. */
export const calendarsJsdomDivergences: string[] = [
  // [noControlledMode]
  '<MonthCalendar /> > warnings > warns for value without onValueChange',
  // [noControlledMode]
  '<MonthRangeCalendar /> > warnings > warns for value without onValueChange',
  // [noControlledMode]
  '<YearCalendar /> > warnings > warns for value without onValueChange',
  // [noControlledMode]
  '<YearRangeCalendar /> > warnings > warns for value without onValueChange',
  // [noChildrenFunction] the Cell's props come from a children function
  '<MonthCalendar /> > warnings > warns for a Cell with month and year',
  // [partWaitsForRoot] a MonthCalendar's MonthGrid inside a YearCalendar waits for its own root
  '<MonthCalendar /> > warnings > warns for a MonthGrid inside a YearCalendar',
  '<YearCalendar /> > warnings > warns for a MonthGrid inside it',
]

/** Failures of a browser run only. */
export const calendarsBrowserDivergences: string[] = [
  // [noHiddenInput]
  '<WeekCalendar /> > forms > makes the hidden input rangeUnderflow for a defaultValue before min',
  // [noHiddenInput]
  '<MonthCalendar /> > forms > reports an outside value through the browser’s range validity',
]
