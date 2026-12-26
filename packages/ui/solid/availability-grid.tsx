import { omit } from 'solid-js'
import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-solid/availability-grid'
import type {
  AvailabilityGridPlainProps,
  AvailabilityGridRootProps,
  AvailabilityGridGridProps,
  AvailabilityGridDayHeaderProps,
  AvailabilityGridTimeHeaderProps,
  AvailabilityGridCellProps,
  AvailabilityGridActiveCellProps,
  AvailabilityGridLegendItemProps,
} from '@hamur/ui-solid/availability-grid'
import {
  availabilityGridClassName,
  availabilityGridCaptionClassName,
  availabilityGridGridClassName,
  availabilityGridGridHeaderClassName,
  availabilityGridGridBodyClassName,
  availabilityGridGridRowClassName,
  availabilityGridDayHeaderClassName,
  availabilityGridTimeHeaderClassName,
  availabilityGridCellClassName,
  availabilityGridActiveCellClassName,
  availabilityGridLegendClassName,
  availabilityGridLegendItemClassName,
} from '../styles/availability-grid.ts'
import { cn } from '../styles/utils.ts'

function AvailabilityGrid(props: AvailabilityGridRootProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.Root
      data-slot="availability-grid"
      class={cn(availabilityGridClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridCaption(props: AvailabilityGridPlainProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.Caption
      data-slot="availability-grid-caption"
      class={cn(availabilityGridCaptionClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridGrid(props: AvailabilityGridGridProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.Grid
      data-slot="availability-grid-grid"
      class={cn(availabilityGridGridClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridGridHeader(props: AvailabilityGridPlainProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.GridHeader
      data-slot="availability-grid-grid-header"
      class={cn(availabilityGridGridHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridGridBody(props: AvailabilityGridPlainProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.GridBody
      data-slot="availability-grid-grid-body"
      class={cn(availabilityGridGridBodyClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridGridRow(props: AvailabilityGridPlainProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.GridRow
      data-slot="availability-grid-grid-row"
      class={cn(availabilityGridGridRowClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridDayHeader(props: AvailabilityGridDayHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.DayHeader
      data-slot="availability-grid-day-header"
      class={cn(availabilityGridDayHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridTimeHeader(props: AvailabilityGridTimeHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.TimeHeader
      data-slot="availability-grid-time-header"
      class={cn(availabilityGridTimeHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridCell(props: AvailabilityGridCellProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.Cell
      data-slot="availability-grid-cell"
      class={cn(availabilityGridCellClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridActiveCell(props: AvailabilityGridActiveCellProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.ActiveCell
      data-slot="availability-grid-active-cell"
      class={cn(availabilityGridActiveCellClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridLegend(props: AvailabilityGridPlainProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.Legend
      data-slot="availability-grid-legend"
      class={cn(availabilityGridLegendClassName, props.class)}
      {...rest}
    />
  )
}

function AvailabilityGridLegendItem(props: AvailabilityGridLegendItemProps) {
  const rest = omit(props, 'class')
  return (
    <AvailabilityGridPrimitive.LegendItem
      data-slot="availability-grid-legend-item"
      class={cn(availabilityGridLegendItemClassName, props.class)}
      {...rest}
    />
  )
}

export {
  AvailabilityGrid,
  AvailabilityGridActiveCell,
  AvailabilityGridCaption,
  AvailabilityGridCell,
  AvailabilityGridDayHeader,
  AvailabilityGridGrid,
  AvailabilityGridGridBody,
  AvailabilityGridGridHeader,
  AvailabilityGridGridRow,
  AvailabilityGridLegend,
  AvailabilityGridLegendItem,
  AvailabilityGridTimeHeader,
}
