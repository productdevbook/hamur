import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'

type Unit = 'day' | 'month' | 'year'

const PAGES = ['visibleMonths', 'visibleYears']
const paged = (on: boolean): Partial<PartNode> =>
  on ? { repeat: PAGES, bind: { offset: '$index' } } : { props: { offset: 0 } }

const picks = (cell: string, prop: string, content: string): PartNode => ({
  part: 'GridBody',
  children: [
    {
      part: 'GridRow',
      each: ['$grid.rows'],
      as: '$row',
      children: [
        {
          part: 'Cell',
          each: ['$row'],
          as: '$entry',
          bind: { [prop]: `$entry.${cell}` },
          children: [{ part: content }],
        },
      ],
    },
  ],
})

const monthGrid = (on: boolean): PartNode => ({
  part: 'MonthGrid',
  ...paged(on),
  fn: { args: ['$grid'] },
  children: [picks('month', 'month', 'Month')],
})

const yearGrid = (on: boolean): PartNode => ({
  part: 'YearGrid',
  ...paged(on),
  fn: { args: ['$grid'] },
  children: [picks('year', 'year', 'Year')],
})

const dayGrid = (on: boolean): PartNode => ({
  part: 'Grid',
  ...paged(on),
  fn: { args: ['$grid'] },
  children: [
    {
      part: 'GridHeader',
      children: [
        {
          part: 'GridRow',
          children: [
            {
              part: 'HeaderCell',
              each: ['$grid.weekdays'],
              as: '$weekday',
              bind: { weekday: '$weekday.index' },
            },
          ],
        },
      ],
    },
    {
      part: 'GridBody',
      children: [
        {
          part: 'GridRow',
          each: ['$grid.weeks'],
          as: '$week',
          children: [
            {
              part: 'Cell',
              each: ['$week'],
              as: '$entry',
              bind: { date: '$entry.date' },
              children: [{ part: 'Day' }],
            },
          ],
        },
      ],
    },
  ],
})

/**
 * What a calendar of `unit` holds, in its component's own parts: Previous and Next, a Heading per
 * visible page (just one in a picker's), a ViewTrigger but in a year calendar, and the grid of each
 * view it can show.
 */
const calendarParts = (unit: Unit, pages: boolean): PartNode[] => [
  { part: 'PrevButton' },
  { part: 'NextButton' },
  { part: 'Heading', ...(pages ? { repeat: PAGES, bind: { offset: '$index' } } : {}) },
  ...(unit === 'year' ? [] : [{ part: 'ViewTrigger' }]),
  ...(unit === 'day' ? [dayGrid(pages)] : []),
  ...(unit === 'year' ? [] : [monthGrid(unit === 'month' && pages)]),
  yearGrid(unit === 'month' && pages),
]

const wrap = (component: string, label: string, description: string, root: PartNode): PartTree => ({
  component,
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: [label] },
      { ...root, keep: true },
      { part: 'Field.Description', children: [description] },
    ],
  },
})

const listed = (name: string) => ({
  from: name,
  list: ['multiple', `!${name}=null`],
  omit: true as const,
})

/**
 * The tree of a calendar (BN-626): `unit` is the grid it chooses in, `range` a range of it. A
 * `multiple` calendar takes its value in a list (a range calendar has no `multiple`).
 */
export const calendarTreeOf = (
  component: string,
  label: string,
  unit: Unit,
  range: boolean,
): PartTree => {
  return wrap(component, label, 'Pick from the grid', {
    part: 'Root',
    options: true,
    props: { locale: 'en-US', today: '2026-11-07' },
    bind: {
      'aria-label': { when: '!field', value: label },
      ...(range
        ? {
            value: { from: 'value', omit: true },
            defaultValue: { from: 'defaultValue', omit: true },
          }
        : {
            multiple: { from: 'multiple', omit: true },
            value: listed('value'),
            defaultValue: listed('defaultValue'),
          }),
    },
    handlers: { onValueChange: 'value?' },
    children: calendarParts(unit, true),
  })
}

const PRESETS: Record<Unit, string> = { day: '2026-11-01', month: '2026-01', year: '2020' }

/**
 * The tree of a picker (BN-626): the Control (a range's start and end around a Separator), the
 * Calendar of `unit` and two Presets outside the popup too when `inline`, and the popup.
 */
export const pickerTreeOf = (
  component: string,
  label: string,
  unit: Unit,
  range: boolean,
): PartTree => {
  const preset = PRESETS[unit]
  const presets: PartNode[] = [
    {
      part: 'Preset',
      props: { value: range ? { start: preset, end: preset } : preset },
      children: ['Fixed'],
    },
    {
      part: 'Preset',
      calls: { value: { template: range ? { start: '$0', end: '$0' } : '$0' } },
      children: ['Today'],
    },
  ]
  const calendar: PartNode = {
    part: 'Calendar',
    scope: 'Calendar',
    children: calendarParts(unit, false),
  }
  return wrap(component, label, 'Type or pick', {
    part: 'Root',
    options: true,
    props: { locale: 'en-US', today: unit === 'month' ? '2026-11' : '2026-11-07' },
    handlers: { onValueChange: 'value?' },
    bind: { value: { from: 'value', omit: true } },
    children: [
      {
        part: 'Control',
        bind: { 'aria-label': { when: '!field', value: label } },
        children: [
          ...(range
            ? [
                { part: 'Input', props: { type: 'start' } },
                { part: 'Separator', children: ['–'] },
                { part: 'Input', props: { type: 'end' } },
              ]
            : [{ part: 'Input' }]),
          { part: 'Clear' },
          { part: 'Trigger' },
        ],
      },
      { ...calendar, when: 'inline' },
      ...presets.map((node) => ({ ...node, when: 'inline' })),
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [calendar, ...presets, { part: 'Close', children: ['Done'] }],
              },
            ],
          },
        ],
      },
    ],
  })
}

const weekGrid: PartNode = {
  part: 'Grid',
  fn: { args: ['$grid'] },
  children: [
    {
      part: 'GridHeader',
      children: [
        {
          part: 'GridRow',
          children: [
            { part: 'WeekNumberHeaderCell', children: ['Wk'] },
            {
              part: 'HeaderCell',
              each: ['$grid.weekdays'],
              as: '$weekday',
              bind: { weekday: '$weekday.index' },
            },
          ],
        },
      ],
    },
    {
      part: 'GridBody',
      children: [
        {
          part: 'Row',
          each: ['$grid.weeks'],
          as: '$entry',
          bind: { value: '$entry.week.start' },
          children: [
            { part: 'WeekNumber' },
            {
              part: 'Cell',
              each: ['$entry.days'],
              as: '$day',
              bind: { date: '$day.date' },
              children: [{ part: 'Day' }],
            },
          ],
        },
      ],
    },
  ],
}

const weekParts: PartNode[] = [
  { part: 'PrevButton' },
  { part: 'NextButton' },
  { part: 'Heading' },
  weekGrid,
]

const WEEK_ROOT = { locale: 'en-US', today: '2026-11-11' }

/** The tree of the WeekCalendar (BN-626): a Grid with a week number column and a Row per week. */
export const weekCalendarTreeOf = (): PartTree =>
  wrap('WeekCalendar', 'Week', 'Pick a row', {
    part: 'Root',
    options: true,
    props: WEEK_ROOT,
    bind: {
      'aria-label': { when: '!field', value: 'Week' },
      value: { from: 'value', omit: true },
    },
    handlers: { onValueChange: 'value?' },
    children: weekParts,
  })

/** The tree of the WeekPicker (BN-626): the Trigger, and the popup (written in place with `inline`) with the Calendar. */
export const weekPickerTreeOf = (): PartTree => {
  const calendar: PartNode = { part: 'Calendar', scope: 'WeekCalendar', children: weekParts }
  return wrap('WeekPicker', 'Week', 'Pick a week', {
    part: 'Root',
    options: true,
    props: WEEK_ROOT,
    bind: { value: { from: 'value', omit: true } },
    handlers: { onValueChange: 'value?' },
    children: [
      {
        part: 'Trigger',
        bind: { 'aria-label': { when: '!field', value: 'Week' } },
        children: [{ part: 'Value' }],
      },
      { ...calendar, when: 'inline' },
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              { part: 'Popup', children: [calendar, { part: 'Close', children: ['Done'] }] },
            ],
          },
        ],
      },
    ],
  })
}

/** The tree of a segment field (BN-626): its Input and, with `clear`, a Clear. */
export const segmentFieldTreeOf = (component: string, label: string): PartTree =>
  wrap(component, label, 'Type each part', {
    part: 'Root',
    options: true,
    props: { locale: 'en-US' },
    bind: {
      'aria-label': { when: '!field', value: label },
      value: { from: 'value', omit: true },
    },
    handlers: { onValueChange: 'value?' },
    children: [{ part: 'Input' }, { part: 'Clear', when: 'clear' }],
  })

/**
 * The tree of a time picker: the Control (a range's start and end around a Separator), and the
 * popup with the List, the Columns, a Preset and Close.
 */
export const timePickerTreeOf = (component: string, label: string, range: boolean): PartTree =>
  wrap(component, label, 'Type or pick', {
    part: 'Root',
    options: true,
    props: { locale: 'en-US', now: '09:00' },
    handlers: { onValueChange: 'value?' },
    bind: { value: { from: 'value', omit: true } },
    children: [
      {
        part: 'Control',
        bind: { 'aria-label': { when: '!field', value: label } },
        children: [
          ...(range
            ? [
                { part: 'Input', props: { type: 'start' } },
                { part: 'Separator', children: ['–'] },
                { part: 'Input', props: { type: 'end' } },
              ]
            : [{ part: 'Input' }]),
          { part: 'Clear' },
          { part: 'Trigger' },
        ],
      },
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'List' },
                  { part: 'Columns' },
                  {
                    part: 'Preset',
                    props: { value: range ? { start: '09:00', end: '17:00' } : '12:00' },
                    children: ['Noon'],
                  },
                  { part: 'Close', children: ['Done'] },
                ],
              },
            ],
          },
        ],
      },
    ],
  })
