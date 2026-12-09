import { Component, Directive, computed, input } from '@angular/core'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import {
  WeekPickerCalendar as WeekPickerCalendarPrimitive,
  WeekPickerClose as WeekPickerClosePrimitive,
  WeekPickerPopup as WeekPickerPopupPrimitive,
  WeekPickerPortal as WeekPickerPortalPrimitive,
  WeekPickerPositioner as WeekPickerPositionerPrimitive,
  WeekPickerRoot,
  WeekPickerTrigger as WeekPickerTriggerPrimitive,
  WeekPickerValue as WeekPickerValuePrimitive,
} from '@hamur/ui-angular/week-picker'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { weekCalendarClassName } from '../../styles/week-calendar.ts'
import {
  weekPickerCloseClassName,
  weekPickerPopupClassName,
  weekPickerTriggerClassName,
  weekPickerValueClassName,
} from '../../styles/week-picker.ts'
import { buttonVariants } from '../button/button.ts'
import { WeekCalendarContent } from '../week-calendar/week-calendar.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiWeekPicker]',
  hostDirectives: [
    {
      directive: WeekPickerRoot,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'actionsRef',
        'value',
        'defaultValue',
        'closeOnSelect',
        'min',
        'max',
        'isWeekDisabled',
        'isWeekUnavailable',
        'locale',
        'weekRule',
        'firstDayOfWeek',
        'minimalDays',
        'visibleMonth',
        'defaultVisibleMonth',
        'fixedWeeks',
        'today',
        'timeZone',
        'highlightedWeek',
        'labels',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'inputRef',
      ],
      outputs: [
        'valueChange',
        'visibleMonthChange',
        'highlightChange',
        'openChange',
        'openChangeComplete',
      ],
    },
  ],
})
class WeekPicker {}

@Directive({
  selector: '[uiWeekPickerValue]',
  hostDirectives: [
    {
      directive: WeekPickerValuePrimitive,
      inputs: ['placeholder', 'children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'week-picker-value', '[class]': 'computedClass()' },
})
class WeekPickerValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(weekPickerValueClassName, this.userClass()))
}

@Component({
  selector: '[uiWeekPickerTrigger]',
  imports: [WeekPickerValue],
  hostDirectives: [
    {
      directive: WeekPickerTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'week-picker-trigger', '[class]': 'computedClass()' },
  template: `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 14h.01" />
      <path d="M12 14h.01" />
      <path d="M16 14h.01" />
      <path d="M8 18h.01" />
      <path d="M12 18h.01" />
      <path d="M16 18h.01" />
    </svg>
    <ng-content>
      <span uiWeekPickerValue></span>
    </ng-content>
  `,
})
class WeekPickerTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: 'outline' }), weekPickerTriggerClassName, this.userClass()),
  )
}

@Directive({
  selector: 'ng-template[uiWeekPickerPortal]',
  hostDirectives: [
    {
      directive: WeekPickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class WeekPickerPortal {}

@Directive({
  selector: '[uiWeekPickerPositioner]',
  hostDirectives: [
    {
      directive: WeekPickerPositionerPrimitive,
      inputs: [
        'anchor',
        'positionMethod',
        'side',
        'sideOffset',
        'align',
        'alignOffset',
        'collisionBoundary',
        'collisionPadding',
        'sticky',
        'arrowPadding',
        'disableAnchorTracking',
        'collisionAvoidance',
        'className',
        'styleFn',
      ],
    },
  ],
  providers: [provideDefaultInputs(PopoverPositioner, { align: 'start', sideOffset: 4 })],
  host: { 'data-slot': 'week-picker-positioner', '[class]': 'computedClass()' },
})
class WeekPickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWeekPickerPopup]',
  hostDirectives: [
    {
      directive: WeekPickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'week-picker-popup', '[class]': 'computedClass()' },
})
class WeekPickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, weekPickerPopupClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiWeekPickerCalendar]',
  imports: [WeekCalendarContent],
  hostDirectives: [{ directive: WeekPickerCalendarPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'week-picker-calendar', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <div uiWeekCalendarContent></div>
    </ng-content>
  `,
})
class WeekPickerCalendar {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(weekCalendarClassName, this.userClass()))
}

@Directive({
  selector: '[uiWeekPickerClose]',
  hostDirectives: [
    {
      directive: WeekPickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'week-picker-close', '[class]': 'computedClass()' },
})
class WeekPickerClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'outline', size: 'sm' }),
      weekPickerCloseClassName,
      this.userClass(),
    ),
  )
}

export {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerClose,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
  WeekPickerValue,
}
