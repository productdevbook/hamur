import { Component, Directive, computed, input } from '@angular/core'
import {
  ProgressIndicator as ProgressIndicatorPrimitive,
  ProgressLabel as ProgressLabelPrimitive,
  ProgressRoot as ProgressRootPrimitive,
  ProgressTrack as ProgressTrackPrimitive,
  ProgressValue as ProgressValuePrimitive,
} from '@hamur/ui-angular/progress'
import {
  progressClassName,
  progressIndicatorClassName,
  progressLabelClassName,
  progressTrackClassName,
  progressValueClassName,
} from '../../styles/progress.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiProgressTrack]',
  hostDirectives: [{ directive: ProgressTrackPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'progress-track', '[class]': 'computedClass()' },
})
class ProgressTrack {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(progressTrackClassName, this.userClass()))
}

@Directive({
  selector: '[uiProgressIndicator]',
  hostDirectives: [{ directive: ProgressIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'progress-indicator', '[class]': 'computedClass()' },
})
class ProgressIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressIndicatorClassName, this.userClass()),
  )
}

/**
 * `<div uiProgress [value]="40"><span uiProgressLabel>Upload</span></div>`: the Base UI root
 * renders its content (a label, a value) and then, from its template, the track and indicator,
 * as base-vega's.
 */
@Component({
  selector: '[uiProgress]',
  imports: [ProgressTrack, ProgressIndicator],
  hostDirectives: [
    {
      directive: ProgressRootPrimitive,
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
  host: { 'data-slot': 'progress', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    <div uiProgressTrack><div uiProgressIndicator></div></div>
  `,
})
class Progress {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(progressClassName, this.userClass()))
}

@Directive({
  selector: '[uiProgressLabel]',
  hostDirectives: [{ directive: ProgressLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'progress-label', '[class]': 'computedClass()' },
})
class ProgressLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(progressLabelClassName, this.userClass()))
}

/** `<span uiProgressValue>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiProgressValue]',
  hostDirectives: [
    { directive: ProgressValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'progress-value', '[class]': 'computedClass()' },
})
class ProgressValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(progressValueClassName, this.userClass()))
}

export { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue }
