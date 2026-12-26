'use client'

import { AvailabilityGrid as AvailabilityGridPrimitive } from '@hamur/ui-react/availability-grid'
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

function AvailabilityGrid({ className, ...props }: AvailabilityGridPrimitive.Root.Props) {
  return (
    <AvailabilityGridPrimitive.Root
      data-slot="availability-grid"
      className={cn(availabilityGridClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridCaption({
  className,
  ...props
}: React.ComponentProps<typeof AvailabilityGridPrimitive.Caption>) {
  return (
    <AvailabilityGridPrimitive.Caption
      data-slot="availability-grid-caption"
      className={cn(availabilityGridCaptionClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridGrid({ className, ...props }: AvailabilityGridPrimitive.Grid.Props) {
  return (
    <AvailabilityGridPrimitive.Grid
      data-slot="availability-grid-grid"
      className={cn(availabilityGridGridClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridGridHeader({
  className,
  ...props
}: AvailabilityGridPrimitive.GridHeader.Props) {
  return (
    <AvailabilityGridPrimitive.GridHeader
      data-slot="availability-grid-grid-header"
      className={cn(availabilityGridGridHeaderClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridGridBody({
  className,
  ...props
}: AvailabilityGridPrimitive.GridBody.Props) {
  return (
    <AvailabilityGridPrimitive.GridBody
      data-slot="availability-grid-grid-body"
      className={cn(availabilityGridGridBodyClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridGridRow({ className, ...props }: AvailabilityGridPrimitive.GridRow.Props) {
  return (
    <AvailabilityGridPrimitive.GridRow
      data-slot="availability-grid-grid-row"
      className={cn(availabilityGridGridRowClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridDayHeader({
  className,
  ...props
}: AvailabilityGridPrimitive.DayHeader.Props) {
  return (
    <AvailabilityGridPrimitive.DayHeader
      data-slot="availability-grid-day-header"
      className={cn(availabilityGridDayHeaderClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridTimeHeader({
  className,
  ...props
}: AvailabilityGridPrimitive.TimeHeader.Props) {
  return (
    <AvailabilityGridPrimitive.TimeHeader
      data-slot="availability-grid-time-header"
      className={cn(availabilityGridTimeHeaderClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridCell({ className, ...props }: AvailabilityGridPrimitive.Cell.Props) {
  return (
    <AvailabilityGridPrimitive.Cell
      data-slot="availability-grid-cell"
      className={cn(availabilityGridCellClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridActiveCell({
  className,
  ...props
}: AvailabilityGridPrimitive.ActiveCell.Props) {
  return (
    <AvailabilityGridPrimitive.ActiveCell
      data-slot="availability-grid-active-cell"
      className={cn(availabilityGridActiveCellClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridLegend({ className, ...props }: AvailabilityGridPrimitive.Legend.Props) {
  return (
    <AvailabilityGridPrimitive.Legend
      data-slot="availability-grid-legend"
      className={cn(availabilityGridLegendClassName, className)}
      {...props}
    />
  )
}

function AvailabilityGridLegendItem({
  className,
  ...props
}: AvailabilityGridPrimitive.LegendItem.Props) {
  return (
    <AvailabilityGridPrimitive.LegendItem
      data-slot="availability-grid-legend-item"
      className={cn(availabilityGridLegendItemClassName, className)}
      {...props}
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
