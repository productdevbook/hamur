import {
  CalendarHeatmapActiveDay,
  CalendarHeatmapCaption,
  CalendarHeatmapCell,
  CalendarHeatmapCornerCell,
  CalendarHeatmapGrid,
  CalendarHeatmapGridBody,
  CalendarHeatmapGridHeader,
  CalendarHeatmapGridRow,
  CalendarHeatmapLegend,
  CalendarHeatmapLegendItem,
  CalendarHeatmapMonthHeader,
  CalendarHeatmapRoot,
  CalendarHeatmapViewport,
  CalendarHeatmapWeekdayHeader,
} from '../../../../src/calendar-heatmap'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const CalendarHeatmap = {
  Root: part(CalendarHeatmapRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onHighlightChange: ['highlightChange', (value) => [value]],
  }),
  Viewport: part(CalendarHeatmapViewport, 'div'),
  Grid: part(CalendarHeatmapGrid, 'table'),
  Caption: part(CalendarHeatmapCaption, 'caption'),
  GridHeader: part(CalendarHeatmapGridHeader, 'thead'),
  GridBody: part(CalendarHeatmapGridBody, 'tbody'),
  GridRow: part(CalendarHeatmapGridRow, 'tr'),
  MonthHeader: part(CalendarHeatmapMonthHeader, 'th'),
  WeekdayHeader: part(CalendarHeatmapWeekdayHeader, 'th'),
  CornerCell: part(CalendarHeatmapCornerCell, 'td'),
  Cell: part(CalendarHeatmapCell, 'td'),
  Legend: part(CalendarHeatmapLegend, 'div'),
  LegendItem: part(CalendarHeatmapLegendItem, 'span'),
  ActiveDay: part(CalendarHeatmapActiveDay, 'div'),
}
