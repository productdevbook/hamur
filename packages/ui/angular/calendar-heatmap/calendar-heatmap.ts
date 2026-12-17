import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  CalendarHeatmapActiveDay as CalendarHeatmapActiveDayPrimitive,
  CalendarHeatmapCaption as CalendarHeatmapCaptionPrimitive,
  CalendarHeatmapCell as CalendarHeatmapCellPrimitive,
  CalendarHeatmapCornerCell as CalendarHeatmapCornerCellPrimitive,
  CalendarHeatmapGrid as CalendarHeatmapGridPrimitive,
  CalendarHeatmapGridBody as CalendarHeatmapGridBodyPrimitive,
  CalendarHeatmapGridHeader as CalendarHeatmapGridHeaderPrimitive,
  CalendarHeatmapGridRow as CalendarHeatmapGridRowPrimitive,
  CalendarHeatmapLegend as CalendarHeatmapLegendPrimitive,
  CalendarHeatmapLegendItem as CalendarHeatmapLegendItemPrimitive,
  CalendarHeatmapMonthHeader as CalendarHeatmapMonthHeaderPrimitive,
  CalendarHeatmapRoot as CalendarHeatmapRootPrimitive,
  CalendarHeatmapViewport as CalendarHeatmapViewportPrimitive,
  CalendarHeatmapWeekdayHeader as CalendarHeatmapWeekdayHeaderPrimitive,
} from '@hamur/ui-angular/calendar-heatmap'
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
} from '../../styles/calendar-heatmap.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiCalendarHeatmap>` */
@Directive({
  selector: '[uiCalendarHeatmap]',
  hostDirectives: [
    {
      directive: CalendarHeatmapRootPrimitive,
      inputs: [
        'data',
        'start',
        'end',
        'today',
        'timeZone',
        'locale',
        'firstDayOfWeek',
        'orientation',
        'levels',
        'selectionMode',
        'value',
        'defaultValue',
        'highlightedDate',
        'labels',
        'getLevel',
        'getAriaValueText',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'highlightChange'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap', '[class]': 'computedClass()' },
})
class CalendarHeatmap {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(calendarHeatmapClassName, this.userClass()))
}

/** `<div uiCalendarHeatmapViewport>` */
@Directive({
  selector: '[uiCalendarHeatmapViewport]',
  hostDirectives: [
    {
      directive: CalendarHeatmapViewportPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-viewport', '[class]': 'computedClass()' },
})
class CalendarHeatmapViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapViewportClassName, this.userClass()),
  )
}

/** `<caption uiCalendarHeatmapCaption>` */
@Directive({
  selector: '[uiCalendarHeatmapCaption]',
  hostDirectives: [
    {
      directive: CalendarHeatmapCaptionPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-caption', '[class]': 'computedClass()' },
})
class CalendarHeatmapCaption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapCaptionClassName, this.userClass()),
  )
}

/** `<thead uiCalendarHeatmapGridHeader>` */
@Directive({
  selector: '[uiCalendarHeatmapGridHeader]',
  hostDirectives: [
    {
      directive: CalendarHeatmapGridHeaderPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-grid-header' },
})
class CalendarHeatmapGridHeader {}

/** `<tbody uiCalendarHeatmapGridBody>` */
@Directive({
  selector: '[uiCalendarHeatmapGridBody]',
  hostDirectives: [
    {
      directive: CalendarHeatmapGridBodyPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-grid-body' },
})
class CalendarHeatmapGridBody {}

/** `<tr uiCalendarHeatmapGridRow>` */
@Directive({
  selector: '[uiCalendarHeatmapGridRow]',
  hostDirectives: [
    {
      directive: CalendarHeatmapGridRowPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-grid-row' },
})
class CalendarHeatmapGridRow {}

/** `<td uiCalendarHeatmapCornerCell>` */
@Directive({
  selector: '[uiCalendarHeatmapCornerCell]',
  hostDirectives: [
    {
      directive: CalendarHeatmapCornerCellPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-corner-cell', '[class]': 'computedClass()' },
})
class CalendarHeatmapCornerCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapCornerCellClassName, this.userClass()),
  )
}

/** `<td uiCalendarHeatmapCell>` */
@Directive({
  selector: '[uiCalendarHeatmapCell]',
  hostDirectives: [
    {
      directive: CalendarHeatmapCellPrimitive,
      inputs: ['date', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-cell', '[class]': 'computedClass()' },
})
class CalendarHeatmapCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapCellClassName, this.userClass()),
  )
}

/** `<div uiCalendarHeatmapLegend>` */
@Directive({
  selector: '[uiCalendarHeatmapLegend]',
  hostDirectives: [
    {
      directive: CalendarHeatmapLegendPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-legend', '[class]': 'computedClass()' },
})
class CalendarHeatmapLegend {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapLegendClassName, this.userClass()),
  )
}

/** `<table uiCalendarHeatmapGrid>` */
@Directive({
  selector: '[uiCalendarHeatmapGrid]',
  exportAs: 'uiCalendarHeatmapGrid',
  hostDirectives: [
    {
      directive: CalendarHeatmapGridPrimitive,
      inputs: ['children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-grid', '[class]': 'computedClass()' },
})
class CalendarHeatmapGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapGridClassName, this.userClass()),
  )
  readonly layout = inject(CalendarHeatmapGridPrimitive).layout
}

/** `<div uiCalendarHeatmapActiveDay>` */
@Directive({
  selector: '[uiCalendarHeatmapActiveDay]',
  exportAs: 'uiCalendarHeatmapActiveDay',
  hostDirectives: [
    {
      directive: CalendarHeatmapActiveDayPrimitive,
      inputs: ['children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-active-day', '[class]': 'computedClass()' },
})
class CalendarHeatmapActiveDay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapActiveDayClassName, this.userClass()),
  )
  readonly day = inject(CalendarHeatmapActiveDayPrimitive).day
}

/** `<th uiCalendarHeatmapMonthHeader>` */
@Directive({
  selector: '[uiCalendarHeatmapMonthHeader]',
  hostDirectives: [
    {
      directive: CalendarHeatmapMonthHeaderPrimitive,
      inputs: ['month', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-month-header', '[class]': 'computedClass()' },
})
class CalendarHeatmapMonthHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapMonthHeaderClassName, this.userClass()),
  )
}

/** `<th uiCalendarHeatmapWeekdayHeader>` */
@Directive({
  selector: '[uiCalendarHeatmapWeekdayHeader]',
  hostDirectives: [
    {
      directive: CalendarHeatmapWeekdayHeaderPrimitive,
      inputs: ['weekday', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-weekday-header', '[class]': 'computedClass()' },
})
class CalendarHeatmapWeekdayHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapWeekdayHeaderClassName, this.userClass()),
  )
}

/** `<span uiCalendarHeatmapLegendItem>` */
@Directive({
  selector: '[uiCalendarHeatmapLegendItem]',
  hostDirectives: [
    {
      directive: CalendarHeatmapLegendItemPrimitive,
      inputs: ['level', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'calendar-heatmap-legend-item', '[class]': 'computedClass()' },
})
class CalendarHeatmapLegendItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(calendarHeatmapLegendItemClassName, this.userClass()),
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
