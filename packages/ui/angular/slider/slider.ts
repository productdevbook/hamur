import { Component, computed, inject, input } from '@angular/core'
import {
  SliderControl as SliderControlPrimitive,
  SliderIndicator as SliderIndicatorPrimitive,
  SliderRoot as SliderRootPrimitive,
  SliderThumb as SliderThumbPrimitive,
  SliderTrack as SliderTrackPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/slider'
import {
  sliderClassName,
  sliderControlClassName,
  sliderRangeClassName,
  sliderThumbClassName,
  sliderTrackClassName,
} from '../../styles/slider.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiSlider [defaultValue]="[25, 75]">`: the Base UI slider with its control, track, range
 * and one thumb per value from the template (a range takes two, a single number one; with no
 * value, two for `min` and `max`, as in React). `thumbAlignment` defaults to React's `edge`
 * (`provideDefaultInputs`); a bound one wins.
 */
@Component({
  selector: '[uiSlider]',
  imports: [
    SliderControlPrimitive,
    SliderIndicatorPrimitive,
    SliderThumbPrimitive,
    SliderTrackPrimitive,
  ],
  hostDirectives: [
    {
      directive: SliderRootPrimitive,
      inputs: [
        'aria-labelledby',
        'value',
        'defaultValue',
        'min',
        'max',
        'step',
        'largeStep',
        'minStepsBetweenValues',
        'disabled',
        'orientation',
        'thumbAlignment',
        'thumbCollisionBehavior',
        'format',
        'locale',
        'id',
        'name',
        'form',
        'className',
        'styleFn',
        'valueCommittedAction',
        'onActionError',
      ],
      outputs: ['valueChange', 'valueCommitted'],
    },
  ],
  providers: [provideDefaultInputs(SliderRootPrimitive, { thumbAlignment: 'edge' })],
  host: { 'data-slot': 'slider', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    <div hamurSliderControl [class]="controlClassName">
      <div hamurSliderTrack data-slot="slider-track" [class]="trackClassName">
        <div hamurSliderIndicator data-slot="slider-range" [class]="rangeClassName"></div>
      </div>
      @for (thumb of thumbs(); track $index) {
        <div
          hamurSliderThumb
          [index]="$index"
          data-slot="slider-thumb"
          [aria-label]="ariaLabel()"
          [getAriaLabel]="getAriaLabel()"
          [class]="thumbClassName"
        ></div>
      }
    </div>
  `,
})
class Slider {
  readonly ariaLabel = input<string | undefined>(undefined, { alias: 'aria-label' })
  readonly getAriaLabel = input<((index: number) => string) | undefined>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly root = inject(SliderRootPrimitive)
  /** One entry per thumb. */
  protected readonly thumbs = computed(() => {
    const value = this.root.value() ?? this.root.defaultValue() ?? [this.root.min(), this.root.max()]
    return Array.isArray(value) ? value : [value]
  })
  protected readonly controlClassName = sliderControlClassName
  protected readonly trackClassName = sliderTrackClassName
  protected readonly rangeClassName = sliderRangeClassName
  protected readonly thumbClassName = sliderThumbClassName
  protected readonly computedClass = computed(() => cn(sliderClassName, this.userClass()))
}

export { Slider }
export { SliderLabel, SliderValue } from '@hamur/ui-angular/slider'
