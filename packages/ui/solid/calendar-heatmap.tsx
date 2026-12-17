import { omit } from 'solid-js'
import { CalendarHeatmap as CalendarHeatmapPrimitive } from '@hamur/ui-solid/calendar-heatmap'
import type {
  CalendarHeatmapActiveDayProps,
  CalendarHeatmapCellProps,
  CalendarHeatmapGridProps,
  CalendarHeatmapLegendItemProps,
  CalendarHeatmapMonthHeaderProps,
  CalendarHeatmapPlainProps,
  CalendarHeatmapRootProps,
  CalendarHeatmapViewportProps,
  CalendarHeatmapWeekdayHeaderProps,
} from '@hamur/ui-solid/calendar-heatmap'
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

function CalendarHeatmap(props: CalendarHeatmapRootProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.Root
      data-slot="calendar-heatmap"
      class={cn(calendarHeatmapClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapViewport(props: CalendarHeatmapViewportProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.Viewport
      data-slot="calendar-heatmap-viewport"
      class={cn(calendarHeatmapViewportClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapGrid(props: CalendarHeatmapGridProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.Grid
      data-slot="calendar-heatmap-grid"
      class={cn(calendarHeatmapGridClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapCaption(props: CalendarHeatmapPlainProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.Caption
      data-slot="calendar-heatmap-caption"
      class={cn(calendarHeatmapCaptionClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapGridHeader(props: CalendarHeatmapPlainProps) {
  return <CalendarHeatmapPrimitive.GridHeader data-slot="calendar-heatmap-grid-header" {...props} />
}

function CalendarHeatmapGridBody(props: CalendarHeatmapPlainProps) {
  return <CalendarHeatmapPrimitive.GridBody data-slot="calendar-heatmap-grid-body" {...props} />
}

function CalendarHeatmapGridRow(props: CalendarHeatmapPlainProps) {
  return <CalendarHeatmapPrimitive.GridRow data-slot="calendar-heatmap-grid-row" {...props} />
}

function CalendarHeatmapCornerCell(props: CalendarHeatmapPlainProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.CornerCell
      data-slot="calendar-heatmap-corner-cell"
      class={cn(calendarHeatmapCornerCellClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapMonthHeader(props: CalendarHeatmapMonthHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.MonthHeader
      data-slot="calendar-heatmap-month-header"
      class={cn(calendarHeatmapMonthHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapWeekdayHeader(props: CalendarHeatmapWeekdayHeaderProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.WeekdayHeader
      data-slot="calendar-heatmap-weekday-header"
      class={cn(calendarHeatmapWeekdayHeaderClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapCell(props: CalendarHeatmapCellProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.Cell
      data-slot="calendar-heatmap-cell"
      class={cn(calendarHeatmapCellClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapLegend(props: CalendarHeatmapPlainProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.Legend
      data-slot="calendar-heatmap-legend"
      class={cn(calendarHeatmapLegendClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapLegendItem(props: CalendarHeatmapLegendItemProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.LegendItem
      data-slot="calendar-heatmap-legend-item"
      class={cn(calendarHeatmapLegendItemClassName, props.class)}
      {...rest}
    />
  )
}

function CalendarHeatmapActiveDay(props: CalendarHeatmapActiveDayProps) {
  const rest = omit(props, 'class')
  return (
    <CalendarHeatmapPrimitive.ActiveDay
      data-slot="calendar-heatmap-active-day"
      class={cn(calendarHeatmapActiveDayClassName, props.class)}
      {...rest}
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
