import { Component, Directive, computed, input } from '@angular/core'
import {
  MeterIndicator as MeterIndicatorPrimitive,
  MeterLabel as MeterLabelPrimitive,
  MeterRoot as MeterRootPrimitive,
  MeterTrack as MeterTrackPrimitive,
  MeterValue as MeterValuePrimitive,
} from '@hamur/ui-angular/meter'
import {
  meterClassName,
  meterIndicatorClassName,
  meterLabelClassName,
  meterTrackClassName,
  meterValueClassName,
} from '../../styles/meter.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), laid out as base-vega's
// Progress (angular/progress/progress.ts).

@Directive({
  selector: '[uiMeterTrack]',
  hostDirectives: [{ directive: MeterTrackPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'meter-track', '[class]': 'computedClass()' },
})
class MeterTrack {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterTrackClassName, this.userClass()))
}

@Directive({
  selector: '[uiMeterIndicator]',
  hostDirectives: [{ directive: MeterIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'meter-indicator', '[class]': 'computedClass()' },
})
class MeterIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterIndicatorClassName, this.userClass()))
}

/**
 * `<div uiMeter [value]="25"><span uiMeterLabel>Storage</span></div>`: the Base UI root renders
 * its content and then, from its template, the track and indicator.
 */
@Component({
  selector: '[uiMeter]',
  imports: [MeterTrack, MeterIndicator],
  hostDirectives: [
    {
      directive: MeterRootPrimitive,
      inputs: [
        'value',
        'min',
        'max',
        'format',
        'locale',
        'getAriaValueText',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'meter', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    <div uiMeterTrack><div uiMeterIndicator></div></div>
  `,
})
class Meter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterClassName, this.userClass()))
}

@Directive({
  selector: '[uiMeterLabel]',
  hostDirectives: [{ directive: MeterLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'meter-label', '[class]': 'computedClass()' },
})
class MeterLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterLabelClassName, this.userClass()))
}

/** `<span uiMeterValue>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiMeterValue]',
  hostDirectives: [
    { directive: MeterValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'meter-value', '[class]': 'computedClass()' },
})
class MeterValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterValueClassName, this.userClass()))
}

export { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue }
