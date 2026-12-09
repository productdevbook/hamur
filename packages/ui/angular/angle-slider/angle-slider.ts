import { Directive, computed, input } from '@angular/core'
import {
  AngleSliderControl as AngleSliderControlPrimitive,
  AngleSliderIndicator as AngleSliderIndicatorPrimitive,
  AngleSliderLabel as AngleSliderLabelPrimitive,
  AngleSliderMarker as AngleSliderMarkerPrimitive,
  AngleSliderRoot as AngleSliderRootPrimitive,
  AngleSliderThumb as AngleSliderThumbPrimitive,
  AngleSliderValue as AngleSliderValuePrimitive,
} from '@hamur/ui-angular/angle-slider'
import {
  angleSliderClassName,
  angleSliderControlClassName,
  angleSliderIndicatorClassName,
  angleSliderLabelClassName,
  angleSliderMarkerClassName,
  angleSliderThumbClassName,
  angleSliderValueClassName,
} from '../../styles/angle-slider.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: Base UI's component ID as slug (docs/design/log/angle-slider.md, decision 56).

/**
 * `<div uiAngleSlider [defaultValue]="90">` around a label and the control, which holds the
 * indicator, the markers, the value and the thumb.
 */
@Directive({
  selector: '[uiAngleSlider]',
  hostDirectives: [
    {
      directive: AngleSliderRootPrimitive,
      inputs: [
        'aria-labelledby',
        'value',
        'defaultValue',
        'disabled',
        'format',
        'locale',
        'id',
        'name',
        'form',
        'step',
        'largeStep',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted'],
    },
  ],
  host: { 'data-slot': 'angle-slider', '[class]': 'computedClass()' },
})
class AngleSlider {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(angleSliderClassName, this.userClass()))
}

@Directive({
  selector: '[uiAngleSliderLabel]',
  hostDirectives: [{ directive: AngleSliderLabelPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'angle-slider-label', '[class]': 'computedClass()' },
})
class AngleSliderLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(angleSliderLabelClassName, this.userClass()))
}

/** `<div uiAngleSliderControl>`: the dial, around the indicator, markers, value and thumb. */
@Directive({
  selector: '[uiAngleSliderControl]',
  hostDirectives: [{ directive: AngleSliderControlPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'angle-slider-control', '[class]': 'computedClass()' },
})
class AngleSliderControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(angleSliderControlClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAngleSliderIndicator]',
  hostDirectives: [{ directive: AngleSliderIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'angle-slider-indicator', '[class]': 'computedClass()' },
})
class AngleSliderIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(angleSliderIndicatorClassName, this.userClass()),
  )
}

/** `<div uiAngleSliderMarker [value]="90">` inside the control, one per tick. */
@Directive({
  selector: '[uiAngleSliderMarker]',
  hostDirectives: [
    { directive: AngleSliderMarkerPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'angle-slider-marker', '[class]': 'computedClass()' },
})
class AngleSliderMarker {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(angleSliderMarkerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAngleSliderThumb]',
  hostDirectives: [
    {
      directive: AngleSliderThumbPrimitive,
      inputs: [
        'aria-label',
        'aria-labelledby',
        'aria-describedby',
        'aria-valuetext',
        'getAriaValueText',
        'inputRef',
        'tabIndex',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'angle-slider-thumb', '[class]': 'computedClass()' },
})
class AngleSliderThumb {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(angleSliderThumbClassName, this.userClass()))
}

/** `<output uiAngleSliderValue>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiAngleSliderValue]',
  hostDirectives: [
    {
      directive: AngleSliderValuePrimitive,
      inputs: ['children', 'aria-live', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'angle-slider-value', '[class]': 'computedClass()' },
})
class AngleSliderValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(angleSliderValueClassName, this.userClass()))
}

export {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
}
