import {
  SchedulerAgenda,
  SchedulerAgendaDay,
  SchedulerAgendaHeading,
  SchedulerEmpty,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridHeader,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerHeading,
  SchedulerMoreButton,
  SchedulerMoveHandle,
  SchedulerNextButton,
  SchedulerNowIndicator,
  SchedulerPlaceholder,
  SchedulerPrevButton,
  SchedulerResizeHandle,
  SchedulerRoot,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
} from '../../../../src/scheduler'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

/** The neutral `on…Change(value, details)` callbacks, from the outputs' `{ value, details }`. */
const change = (emitter: string): PartDef['outputs'][string] => [
  emitter,
  (event) => [event.value, event.details],
]

export const Scheduler = {
  Root: part(SchedulerRoot, 'div', {
    onViewChange: change('viewChange'),
    onDateChange: change('dateChange'),
    onValueChange: change('valueChange'),
    onEventChange: change('eventChange'),
  }),
  Heading: part(SchedulerHeading, 'h2'),
  PrevButton: part(SchedulerPrevButton, 'button'),
  NextButton: part(SchedulerNextButton, 'button'),
  TodayButton: part(SchedulerTodayButton, 'button'),
  Grid: part(SchedulerGrid, 'div'),
  GridHeader: part(SchedulerGridHeader, 'div'),
  GridBody: part(SchedulerGridBody, 'div'),
  GridRow: part(SchedulerGridRow, 'div'),
  HeaderCell: part(SchedulerHeaderCell, 'div'),
  RowHeader: part(SchedulerRowHeader, 'div'),
  Slot: part(SchedulerSlot, 'div'),
  Event: part(SchedulerEvent, 'div', { onAction: ['action', (details) => [details]] }),
  MoveHandle: part(SchedulerMoveHandle, 'button'),
  ResizeHandle: part(SchedulerResizeHandle, 'button'),
  Placeholder: part(SchedulerPlaceholder, 'div'),
  NowIndicator: part(SchedulerNowIndicator, 'div'),
  MoreButton: part(SchedulerMoreButton, 'button'),
  Agenda: part(SchedulerAgenda, 'div'),
  AgendaDay: part(SchedulerAgendaDay, 'div'),
  AgendaHeading: part(SchedulerAgendaHeading, 'h3'),
  Empty: part(SchedulerEmpty, 'div'),
}
