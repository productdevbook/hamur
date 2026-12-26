import { Directive, computed, inject, input } from '@angular/core'
import {
  AvailabilityGridRoot as AvailabilityGridRootPrimitive,
  AvailabilityGridCaption as AvailabilityGridCaptionPrimitive,
  AvailabilityGridGrid as AvailabilityGridGridPrimitive,
  AvailabilityGridGridHeader as AvailabilityGridGridHeaderPrimitive,
  AvailabilityGridGridBody as AvailabilityGridGridBodyPrimitive,
  AvailabilityGridGridRow as AvailabilityGridGridRowPrimitive,
  AvailabilityGridDayHeader as AvailabilityGridDayHeaderPrimitive,
  AvailabilityGridTimeHeader as AvailabilityGridTimeHeaderPrimitive,
  AvailabilityGridCell as AvailabilityGridCellPrimitive,
  AvailabilityGridActiveCell as AvailabilityGridActiveCellPrimitive,
  AvailabilityGridLegend as AvailabilityGridLegendPrimitive,
  AvailabilityGridLegendItem as AvailabilityGridLegendItemPrimitive,
} from '@hamur/ui-angular/availability-grid'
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
} from '../../styles/availability-grid.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiAvailabilityGrid]',
  hostDirectives: [
    {
      directive: AvailabilityGridRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'days',
        'locale',
        'firstDayOfWeek',
        'minTime',
        'maxTime',
        'slotDuration',
        'paintMode',
        'touchMode',
        'longPressDelay',
        'responses',
        'levels',
        'readOnly',
        'disabled',
        'required',
        'name',
        'form',
        'labels',
        'isSlotUnavailable',
        'getLevel',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'availability-grid', '[class]': 'computedClass()' },
})
class AvailabilityGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(availabilityGridClassName, this.userClass()))
}

@Directive({
  selector: '[uiAvailabilityGridCaption]',
  hostDirectives: [
    { directive: AvailabilityGridCaptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-caption', '[class]': 'computedClass()' },
})
class AvailabilityGridCaption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridCaptionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridGrid]',
  exportAs: 'uiAvailabilityGridGrid',
  hostDirectives: [
    { directive: AvailabilityGridGridPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-grid', '[class]': 'computedClass()' },
})
class AvailabilityGridGrid {
  readonly layout = inject(AvailabilityGridGridPrimitive).layout

  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridGridClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridGridHeader]',
  hostDirectives: [
    { directive: AvailabilityGridGridHeaderPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-grid-header', '[class]': 'computedClass()' },
})
class AvailabilityGridGridHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridGridHeaderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridGridBody]',
  hostDirectives: [
    { directive: AvailabilityGridGridBodyPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-grid-body', '[class]': 'computedClass()' },
})
class AvailabilityGridGridBody {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridGridBodyClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridGridRow]',
  hostDirectives: [
    { directive: AvailabilityGridGridRowPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-grid-row', '[class]': 'computedClass()' },
})
class AvailabilityGridGridRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridGridRowClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridDayHeader]',
  hostDirectives: [
    { directive: AvailabilityGridDayHeaderPrimitive, inputs: ['day', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-day-header', '[class]': 'computedClass()' },
})
class AvailabilityGridDayHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridDayHeaderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridTimeHeader]',
  hostDirectives: [
    { directive: AvailabilityGridTimeHeaderPrimitive, inputs: ['time', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-time-header', '[class]': 'computedClass()' },
})
class AvailabilityGridTimeHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridTimeHeaderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridCell]',
  hostDirectives: [
    { directive: AvailabilityGridCellPrimitive, inputs: ['day', 'time', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-cell', '[class]': 'computedClass()' },
})
class AvailabilityGridCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridCellClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridActiveCell]',
  exportAs: 'uiAvailabilityGridActiveCell',
  hostDirectives: [
    {
      directive: AvailabilityGridActiveCellPrimitive,
      inputs: ['children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'availability-grid-active-cell', '[class]': 'computedClass()' },
})
class AvailabilityGridActiveCell {
  readonly cell = inject(AvailabilityGridActiveCellPrimitive).cell
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridActiveCellClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridLegend]',
  hostDirectives: [
    { directive: AvailabilityGridLegendPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-legend', '[class]': 'computedClass()' },
})
class AvailabilityGridLegend {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridLegendClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAvailabilityGridLegendItem]',
  hostDirectives: [
    { directive: AvailabilityGridLegendItemPrimitive, inputs: ['level', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'availability-grid-legend-item', '[class]': 'computedClass()' },
})
class AvailabilityGridLegendItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(availabilityGridLegendItemClassName, this.userClass()),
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
