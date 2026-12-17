'use client'

import type * as React from 'react'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-react/calendar-heatmap'
import {
  calendarHeatmapActiveDayClassName,
  calendarHeatmapCaptionClassName,
  calendarHeatmapCellClassName,
  calendarHeatmapClassName,
  calendarHeatmapCornerCellClassName,
  calendarHeatmapGridClassName,
  calendarHeatmapLegendClassName,
  calendarHeatmapLegendItemClassName,
  calendarHeatmapMonthHeaderClassName,
  calendarHeatmapViewportClassName,
  calendarHeatmapWeekdayHeaderClassName,
} from '../styles/calendar-heatmap.ts'
import { cn } from '../styles/utils.ts'

function CalendarHeatmap({ className, ...props }: CalendarHeatmapPrimitive.Root.Props) {
  return (
    <CalendarHeatmapPrimitive.Root
      data-slot="calendar-heatmap"
      className={cn(calendarHeatmapClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapViewport({ className, ...props }: CalendarHeatmapPrimitive.Viewport.Props) {
  return (
    <CalendarHeatmapPrimitive.Viewport
      data-slot="calendar-heatmap-viewport"
      className={cn(calendarHeatmapViewportClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapGrid({ className, ...props }: CalendarHeatmapPrimitive.Grid.Props) {
  return (
    <CalendarHeatmapPrimitive.Grid
      data-slot="calendar-heatmap-grid"
      className={cn(calendarHeatmapGridClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapCaption({
  className,
  ...props
}: React.ComponentProps<typeof CalendarHeatmapPrimitive.Caption>) {
  return (
    <CalendarHeatmapPrimitive.Caption
      data-slot="calendar-heatmap-caption"
      className={cn(calendarHeatmapCaptionClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapGridHeader({ ...props }: CalendarHeatmapPrimitive.GridHeader.Props) {
  return <CalendarHeatmapPrimitive.GridHeader data-slot="calendar-heatmap-grid-header" {...props} />
}

function CalendarHeatmapGridBody({ ...props }: CalendarHeatmapPrimitive.GridBody.Props) {
  return <CalendarHeatmapPrimitive.GridBody data-slot="calendar-heatmap-grid-body" {...props} />
}

function CalendarHeatmapGridRow({ ...props }: CalendarHeatmapPrimitive.GridRow.Props) {
  return <CalendarHeatmapPrimitive.GridRow data-slot="calendar-heatmap-grid-row" {...props} />
}

function CalendarHeatmapCornerCell({
  className,
  ...props
}: CalendarHeatmapPrimitive.CornerCell.Props) {
  return (
    <CalendarHeatmapPrimitive.CornerCell
      data-slot="calendar-heatmap-corner-cell"
      className={cn(calendarHeatmapCornerCellClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapMonthHeader({
  className,
  ...props
}: CalendarHeatmapPrimitive.MonthHeader.Props) {
  return (
    <CalendarHeatmapPrimitive.MonthHeader
      data-slot="calendar-heatmap-month-header"
      className={cn(calendarHeatmapMonthHeaderClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapWeekdayHeader({
  className,
  ...props
}: CalendarHeatmapPrimitive.WeekdayHeader.Props) {
  return (
    <CalendarHeatmapPrimitive.WeekdayHeader
      data-slot="calendar-heatmap-weekday-header"
      className={cn(calendarHeatmapWeekdayHeaderClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapCell({ className, ...props }: CalendarHeatmapPrimitive.Cell.Props) {
  return (
    <CalendarHeatmapPrimitive.Cell
      data-slot="calendar-heatmap-cell"
      className={cn(calendarHeatmapCellClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapLegend({ className, ...props }: CalendarHeatmapPrimitive.Legend.Props) {
  return (
    <CalendarHeatmapPrimitive.Legend
      data-slot="calendar-heatmap-legend"
      className={cn(calendarHeatmapLegendClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapLegendItem({
  className,
  ...props
}: CalendarHeatmapPrimitive.LegendItem.Props) {
  return (
    <CalendarHeatmapPrimitive.LegendItem
      data-slot="calendar-heatmap-legend-item"
      className={cn(calendarHeatmapLegendItemClassName, className)}
      {...props}
    />
  )
}

function CalendarHeatmapActiveDay({
  className,
  ...props
}: CalendarHeatmapPrimitive.ActiveDay.Props) {
  return (
    <CalendarHeatmapPrimitive.ActiveDay
      data-slot="calendar-heatmap-active-day"
      className={cn(calendarHeatmapActiveDayClassName, className)}
      {...props}
    />
  )
}

export {
  CalendarHeatmap,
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
  CalendarHeatmapViewport,
  CalendarHeatmapWeekdayHeader,
}
