import { Component, Directive, computed, input } from '@angular/core'
import {
  SchedulerAgenda as SchedulerAgendaPrimitive,
  SchedulerAgendaContent as SchedulerAgendaContentPrimitive,
  SchedulerAgendaDay as SchedulerAgendaDayPrimitive,
  SchedulerAgendaHeading as SchedulerAgendaHeadingPrimitive,
  SchedulerEmpty as SchedulerEmptyPrimitive,
  SchedulerEvent as SchedulerEventPrimitive,
  SchedulerGrid as SchedulerGridPrimitive,
  SchedulerGridBody as SchedulerGridBodyPrimitive,
  SchedulerGridContent as SchedulerGridContentPrimitive,
  SchedulerGridHeader as SchedulerGridHeaderPrimitive,
  SchedulerGridRow as SchedulerGridRowPrimitive,
  SchedulerHeaderCell as SchedulerHeaderCellPrimitive,
  SchedulerHeading as SchedulerHeadingPrimitive,
  SchedulerMoreButton as SchedulerMoreButtonPrimitive,
  SchedulerMoveHandle as SchedulerMoveHandlePrimitive,
  SchedulerNextButton as SchedulerNextButtonPrimitive,
  SchedulerNowIndicator as SchedulerNowIndicatorPrimitive,
  SchedulerPlaceholder as SchedulerPlaceholderPrimitive,
  SchedulerPrevButton as SchedulerPrevButtonPrimitive,
  SchedulerResizeHandle as SchedulerResizeHandlePrimitive,
  SchedulerRoot as SchedulerRootPrimitive,
  SchedulerRowHeader as SchedulerRowHeaderPrimitive,
  SchedulerSlot as SchedulerSlotPrimitive,
  SchedulerTodayButton as SchedulerTodayButtonPrimitive,
} from '@hamur/ui-angular/scheduler'
import type {
  SchedulerAgendaContentContext,
  SchedulerGridContentContext,
} from '@hamur/ui-angular/scheduler'
import type { VariantProps } from 'class-variance-authority'
import {
  schedulerAgendaClassName,
  schedulerAgendaDayClassName,
  schedulerAgendaHeadingClassName,
  schedulerClassName,
  schedulerEmptyClassName,
  schedulerEventClassName,
  schedulerGridBodyClassName,
  schedulerGridClassName,
  schedulerGridHeaderClassName,
  schedulerGridRowClassName,
  schedulerHeaderCellClassName,
  schedulerHeadingClassName,
  schedulerMoreButtonClassName,
  schedulerMoveHandleClassName,
  schedulerMoveHandleIconClassName,
  schedulerNavigationButtonClassName,
  schedulerNavigationIconClassName,
  schedulerNowIndicatorClassName,
  schedulerPlaceholderClassName,
  schedulerResizeHandleClassName,
  schedulerRowHeaderClassName,
  schedulerSlotClassName,
} from '../../styles/scheduler.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiScheduler]',
  hostDirectives: [
    {
      directive: SchedulerRootPrimitive,
      inputs: [
        'view',
        'defaultView',
        'date',
        'defaultDate',
        'events',
        'value',
        'defaultValue',
        'slotDuration',
        'snapDuration',
        'largeStep',
        'defaultEventDuration',
        'minTime',
        'maxTime',
        'scrollToTime',
        'agendaDays',
        'fixedWeeks',
        'locale',
        'firstDayOfWeek',
        'isSlotUnavailable',
        'readOnly',
        'disabled',
        'longPressDelay',
        'today',
        'now',
        'timeZone',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['viewChange', 'dateChange', 'valueChange', 'eventChange'],
    },
  ],
  host: { 'data-slot': 'scheduler', '[class]': 'computedClass()' },
})
class Scheduler {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerClassName, this.userClass()))
}

@Directive({
  selector: '[uiSchedulerHeading]',
  hostDirectives: [
    { directive: SchedulerHeadingPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'scheduler-heading', '[class]': 'computedClass()' },
})
class SchedulerHeading {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerHeadingClassName, this.userClass()))
}

@Component({
  selector: '[uiSchedulerPrevButton]',
  hostDirectives: [
    {
      directive: SchedulerPrevButtonPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scheduler-prev-button', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="iconClassName"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </ng-content>
  `,
})
class SchedulerPrevButton {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = schedulerNavigationIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      schedulerNavigationButtonClassName,
      this.userClass(),
    ),
  )
}

@Component({
  selector: '[uiSchedulerNextButton]',
  hostDirectives: [
    {
      directive: SchedulerNextButtonPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scheduler-next-button', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="iconClassName"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </ng-content>
  `,
})
class SchedulerNextButton {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = schedulerNavigationIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      schedulerNavigationButtonClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiSchedulerTodayButton]',
  hostDirectives: [
    {
      directive: SchedulerTodayButtonPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scheduler-today-button', '[class]': 'computedClass()' },
})
class SchedulerTodayButton {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      schedulerNavigationButtonClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiSchedulerGrid]',
  hostDirectives: [
    { directive: SchedulerGridPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'scheduler-grid', '[class]': 'computedClass()' },
})
class SchedulerGridElement {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerGridClassName, this.userClass()))
}

@Directive({
  selector: 'ng-template[uiSchedulerGridContent]',
  hostDirectives: [SchedulerGridContentPrimitive],
})
class SchedulerGridContent {
  static ngTemplateContextGuard(
    _directive: SchedulerGridContent,
    _context: unknown,
  ): _context is SchedulerGridContentContext {
    return true
  }
}

const SchedulerGrid = [SchedulerGridElement, SchedulerGridContent] as const

@Directive({
  selector: '[uiSchedulerGridHeader]',
  hostDirectives: [{ directive: SchedulerGridHeaderPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'scheduler-grid-header', '[class]': 'computedClass()' },
})
class SchedulerGridHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerGridHeaderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerGridBody]',
  hostDirectives: [{ directive: SchedulerGridBodyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'scheduler-grid-body', '[class]': 'computedClass()' },
})
class SchedulerGridBody {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerGridBodyClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerGridRow]',
  hostDirectives: [{ directive: SchedulerGridRowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'scheduler-grid-row', '[class]': 'computedClass()' },
})
class SchedulerGridRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerGridRowClassName, this.userClass()))
}

@Directive({
  selector: '[uiSchedulerHeaderCell]',
  hostDirectives: [
    {
      directive: SchedulerHeaderCellPrimitive,
      inputs: ['date', 'weekday', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scheduler-header-cell', '[class]': 'computedClass()' },
})
class SchedulerHeaderCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerHeaderCellClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerRowHeader]',
  hostDirectives: [
    { directive: SchedulerRowHeaderPrimitive, inputs: ['time', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'scheduler-row-header', '[class]': 'computedClass()' },
})
class SchedulerRowHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerRowHeaderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerSlot]',
  hostDirectives: [
    { directive: SchedulerSlotPrimitive, inputs: ['start', 'date', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'scheduler-slot', '[class]': 'computedClass()' },
})
class SchedulerSlot {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerSlotClassName, this.userClass()))
}

@Directive({
  selector: '[uiSchedulerEvent]',
  hostDirectives: [
    {
      directive: SchedulerEventPrimitive,
      inputs: ['event', 'segment', 'disabled', 'className', 'styleFn'],
      outputs: ['action'],
    },
  ],
  host: { 'data-slot': 'scheduler-event', '[class]': 'computedClass()' },
})
class SchedulerEvent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerEventClassName, this.userClass()))
}

@Component({
  selector: '[uiSchedulerMoveHandle]',
  hostDirectives: [
    {
      directive: SchedulerMoveHandlePrimitive,
      inputs: ['event', 'segment', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scheduler-move-handle', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="iconClassName"
      >
        <circle cx="9" cy="12" r="1" />
        <circle cx="9" cy="5" r="1" />
        <circle cx="9" cy="19" r="1" />
        <circle cx="15" cy="12" r="1" />
        <circle cx="15" cy="5" r="1" />
        <circle cx="15" cy="19" r="1" />
      </svg>
    </ng-content>
  `,
})
class SchedulerMoveHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = schedulerMoveHandleIconClassName
  protected readonly computedClass = computed(() =>
    cn(schedulerMoveHandleClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerResizeHandle]',
  hostDirectives: [
    {
      directive: SchedulerResizeHandlePrimitive,
      inputs: ['edge', 'event', 'segment', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scheduler-resize-handle', '[class]': 'computedClass()' },
})
class SchedulerResizeHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerResizeHandleClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerPlaceholder]',
  hostDirectives: [{ directive: SchedulerPlaceholderPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'scheduler-placeholder', '[class]': 'computedClass()' },
})
class SchedulerPlaceholder {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerPlaceholderClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerNowIndicator]',
  hostDirectives: [{ directive: SchedulerNowIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'scheduler-now-indicator', '[class]': 'computedClass()' },
})
class SchedulerNowIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerNowIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerMoreButton]',
  hostDirectives: [
    {
      directive: SchedulerMoreButtonPrimitive,
      inputs: ['date', 'count', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'scheduler-more-button', '[class]': 'computedClass()' },
})
class SchedulerMoreButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerMoreButtonClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerAgenda]',
  hostDirectives: [
    { directive: SchedulerAgendaPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'scheduler-agenda', '[class]': 'computedClass()' },
})
class SchedulerAgendaElement {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerAgendaClassName, this.userClass()))
}

@Directive({
  selector: 'ng-template[uiSchedulerAgendaContent]',
  hostDirectives: [SchedulerAgendaContentPrimitive],
})
class SchedulerAgendaContent {
  static ngTemplateContextGuard(
    _directive: SchedulerAgendaContent,
    _context: unknown,
  ): _context is SchedulerAgendaContentContext {
    return true
  }
}

const SchedulerAgenda = [SchedulerAgendaElement, SchedulerAgendaContent] as const

@Directive({
  selector: '[uiSchedulerAgendaDay]',
  hostDirectives: [
    { directive: SchedulerAgendaDayPrimitive, inputs: ['date', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'scheduler-agenda-day', '[class]': 'computedClass()' },
})
class SchedulerAgendaDay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerAgendaDayClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerAgendaHeading]',
  hostDirectives: [
    { directive: SchedulerAgendaHeadingPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'scheduler-agenda-heading', '[class]': 'computedClass()' },
})
class SchedulerAgendaHeading {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(schedulerAgendaHeadingClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSchedulerEmpty]',
  hostDirectives: [{ directive: SchedulerEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'scheduler-empty', '[class]': 'computedClass()' },
})
class SchedulerEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(schedulerEmptyClassName, this.userClass()))
}

export {
  Scheduler,
  SchedulerAgenda,
  SchedulerAgendaContent,
  SchedulerAgendaDay,
  SchedulerAgendaElement,
  SchedulerAgendaHeading,
  SchedulerEmpty,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridContent,
  SchedulerGridElement,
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
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
}
