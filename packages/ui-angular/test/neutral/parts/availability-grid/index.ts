import {
  AvailabilityGridRoot,
  AvailabilityGridCaption,
  AvailabilityGridGrid,
  AvailabilityGridGridHeader,
  AvailabilityGridGridBody,
  AvailabilityGridGridRow,
  AvailabilityGridDayHeader,
  AvailabilityGridTimeHeader,
  AvailabilityGridCell,
  AvailabilityGridActiveCell,
  AvailabilityGridLegend,
  AvailabilityGridLegendItem,
} from '../../../../src/availability-grid'
import type { PartDef } from '../../renderer'

export const AvailabilityGrid = {
  Root: {
    kind: 'part',
    directive: AvailabilityGridRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Caption: {
    kind: 'part',
    directive: AvailabilityGridCaption,
    tag: 'caption',
    outputs: {},
  } satisfies PartDef,
  Grid: {
    kind: 'part',
    directive: AvailabilityGridGrid,
    tag: 'table',
    outputs: {},
  } satisfies PartDef,
  GridHeader: {
    kind: 'part',
    directive: AvailabilityGridGridHeader,
    tag: 'thead',
    outputs: {},
  } satisfies PartDef,
  GridBody: {
    kind: 'part',
    directive: AvailabilityGridGridBody,
    tag: 'tbody',
    outputs: {},
  } satisfies PartDef,
  GridRow: {
    kind: 'part',
    directive: AvailabilityGridGridRow,
    tag: 'tr',
    outputs: {},
  } satisfies PartDef,
  DayHeader: {
    kind: 'part',
    directive: AvailabilityGridDayHeader,
    tag: 'th',
    outputs: {},
  } satisfies PartDef,
  TimeHeader: {
    kind: 'part',
    directive: AvailabilityGridTimeHeader,
    tag: 'th',
    outputs: {},
  } satisfies PartDef,
  Cell: {
    kind: 'part',
    directive: AvailabilityGridCell,
    tag: 'td',
    outputs: {},
  } satisfies PartDef,
  ActiveCell: {
    kind: 'part',
    directive: AvailabilityGridActiveCell,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Legend: {
    kind: 'part',
    directive: AvailabilityGridLegend,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  LegendItem: {
    kind: 'part',
    directive: AvailabilityGridLegendItem,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
