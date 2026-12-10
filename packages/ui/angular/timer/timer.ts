import { Component, Directive, computed, input } from '@angular/core'
import {
  TimerLabel as TimerLabelPrimitive,
  TimerRoot as TimerRootPrimitive,
  TimerSegment as TimerSegmentPrimitive,
  TimerSegmentLabel as TimerSegmentLabelPrimitive,
  TimerSeparator as TimerSeparatorPrimitive,
  TimerTrigger as TimerTriggerPrimitive,
  TimerValue as TimerValuePrimitive,
} from '@hamur/ui-angular/timer'
import type { VariantProps } from 'class-variance-authority'
import {
  timerClassName,
  timerLabelClassName,
  timerSegmentClassName,
  timerSegmentLabelClassName,
  timerSeparatorClassName,
  timerTriggerClassName,
  timerTriggerPauseClassName,
  timerTriggerPlayClassName,
  timerTriggerRestartClassName,
  timerValueClassName,
} from '../../styles/timer.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiTimer]',
  hostDirectives: [
    {
      directive: TimerRootPrimitive,
      inputs: [
        'mode',
        'duration',
        'target',
        'value',
        'defaultValue',
        'autoStart',
        'interval',
        'largestUnit',
        'overtime',
        'announce',
        'locale',
        'labels',
        'now',
        'disabled',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'tick', 'complete'],
    },
  ],
  host: { 'data-slot': 'timer', '[class]': 'computedClass()' },
})
class Timer {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timerClassName, this.userClass()))
}

@Directive({
  selector: '[uiTimerLabel]',
  hostDirectives: [{ directive: TimerLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'timer-label', '[class]': 'computedClass()' },
})
class TimerLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timerLabelClassName, this.userClass()))
}

@Directive({
  selector: '[uiTimerValue]',
  hostDirectives: [{ directive: TimerValuePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'timer-value', '[class]': 'computedClass()' },
})
class TimerValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timerValueClassName, this.userClass()))
}

@Directive({
  selector: '[uiTimerSegment]',
  hostDirectives: [{ directive: TimerSegmentPrimitive, inputs: ['unit', 'className', 'styleFn'] }],
  host: { 'data-slot': 'timer-segment', '[class]': 'computedClass()' },
})
class TimerSegment {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timerSegmentClassName, this.userClass()))
}

@Directive({
  selector: '[uiTimerSegmentLabel]',
  hostDirectives: [
    {
      directive: TimerSegmentLabelPrimitive,
      inputs: ['unit', 'unitDisplay', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'timer-segment-label', '[class]': 'computedClass()' },
})
class TimerSegmentLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(timerSegmentLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTimerSeparator]',
  hostDirectives: [{ directive: TimerSeparatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'timer-separator', '[class]': 'computedClass()' },
})
class TimerSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(timerSeparatorClassName, this.userClass()))
}

@Component({
  selector: '[uiTimerTrigger]',
  hostDirectives: [
    {
      directive: TimerTriggerPrimitive,
      inputs: ['action', 'amount', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'timer-trigger', '[class]': 'computedClass()' },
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
        [attr.class]="playClassName"
      >
        <path
          d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
        />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="pauseClassName"
      >
        <rect x="14" y="3" width="5" height="18" rx="1" />
        <rect x="5" y="3" width="5" height="18" rx="1" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="restartClassName"
      >
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    </ng-content>
  `,
})
class TimerTrigger {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly playClassName = timerTriggerPlayClassName
  protected readonly pauseClassName = timerTriggerPauseClassName
  protected readonly restartClassName = timerTriggerRestartClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      timerTriggerClassName,
      this.userClass(),
    ),
  )
}

export {
  Timer,
  TimerLabel,
  TimerSegment,
  TimerSegmentLabel,
  TimerSeparator,
  TimerTrigger,
  TimerValue,
}
