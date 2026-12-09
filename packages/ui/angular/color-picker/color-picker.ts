import { Component, Directive, computed, input } from '@angular/core'
import {
  ColorPickerArea as ColorPickerAreaPrimitive,
  ColorPickerAreaThumb as ColorPickerAreaThumbPrimitive,
  ColorPickerChannelInput as ColorPickerChannelInputPrimitive,
  ColorPickerChannelSlider as ColorPickerChannelSliderPrimitive,
  ColorPickerChannelSliderThumb as ColorPickerChannelSliderThumbPrimitive,
  ColorPickerClose as ColorPickerClosePrimitive,
  ColorPickerEyeDropper as ColorPickerEyeDropperPrimitive,
  ColorPickerInput as ColorPickerInputPrimitive,
  ColorPickerPopup as ColorPickerPopupPrimitive,
  ColorPickerPortal as ColorPickerPortalPrimitive,
  ColorPickerPositioner as ColorPickerPositionerPrimitive,
  ColorPickerRoot as ColorPickerRootPrimitive,
  ColorPickerSwatch as ColorPickerSwatchPrimitive,
  ColorPickerTrigger as ColorPickerTriggerPrimitive,
  ColorPickerValue as ColorPickerValuePrimitive,
  ColorPickerWheel as ColorPickerWheelPrimitive,
  ColorPickerWheelThumb as ColorPickerWheelThumbPrimitive,
} from '@hamur/ui-angular/color-picker'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import {
  colorPickerAreaClassName,
  colorPickerAreaThumbClassName,
  colorPickerChannelInputClassName,
  colorPickerChannelSliderClassName,
  colorPickerChannelSliderThumbClassName,
  colorPickerClassName,
  colorPickerCloseClassName,
  colorPickerEyeDropperClassName,
  colorPickerInputClassName,
  colorPickerPopupClassName,
  colorPickerPositionerClassName,
  colorPickerSwatchClassName,
  colorPickerTriggerSwatchClassName,
  colorPickerValueClassName,
  colorPickerWheelClassName,
  colorPickerWheelThumbClassName,
} from '../../styles/color-picker.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10). The Trigger, Close and
// EyeDropper take the `buttonVariants` the button item exports. The popup is written as
// `<ng-template uiColorPickerPortal>` > `uiColorPickerPositioner` > `uiColorPickerPopup`.

/**
 * `<div uiColorPicker aria-label="Background" defaultValue="#3366ff">`: inline around the editor
 * parts, or with a `uiColorPickerTrigger` and a portal for them in a popup.
 */
@Directive({
  selector: '[uiColorPicker]',
  hostDirectives: [
    {
      directive: ColorPickerRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'format',
        'colorSpace',
        'gamut',
        'disabled',
        'readOnly',
        'required',
        'labels',
        'getColorName',
        'locale',
        'name',
        'form',
        'id',
        'inputRef',
        'open',
        'defaultOpen',
        'modal',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted', 'openChange', 'openChangeComplete'],
    },
  ],
  host: { 'data-slot': 'color-picker', '[class]': 'computedClass()' },
})
class ColorPicker {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(colorPickerClassName, this.userClass()))
}

/** `<button uiColorPickerTrigger>`: the outline variant, a swatch of the color before the content. */
@Component({
  selector: '[uiColorPickerTrigger]',
  hostDirectives: [
    {
      directive: ColorPickerTriggerPrimitive,
      inputs: [
        'disabled',
        'nativeButton',
        'id',
        'payload',
        'handle',
        'openOnHover',
        'delay',
        'closeDelay',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'color-picker-trigger', '[class]': 'computedClass()' },
  template: `
    <span aria-hidden="true" [attr.class]="swatchClassName"></span>
    <ng-content />
  `,
})
class ColorPickerTrigger {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly swatchClassName = colorPickerTriggerSwatchClassName
  protected readonly computedClass = computed(() =>
    cn(buttonVariants({ variant: this.variant() }), this.userClass()),
  )
}

/** On an `ng-template`: `<ng-template uiColorPickerPortal>`. */
@Directive({
  selector: 'ng-template[uiColorPickerPortal]',
  hostDirectives: [
    {
      directive: ColorPickerPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class ColorPickerPortal {}

/** `<div uiColorPickerPositioner>`: `sideOffset` is 4 unless bound. */
@Directive({
  selector: '[uiColorPickerPositioner]',
  hostDirectives: [
    {
      directive: ColorPickerPositionerPrimitive,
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
  providers: [provideDefaultInputs(PopoverPositioner, { sideOffset: 4 })],
  host: { 'data-slot': 'color-picker-positioner', '[class]': 'computedClass()' },
})
class ColorPickerPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorPickerPositionerClassName, this.userClass()),
  )
}

/** `<div uiColorPickerPopup>` inside `uiColorPickerPositioner`. */
@Directive({
  selector: '[uiColorPickerPopup]',
  hostDirectives: [
    {
      directive: ColorPickerPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-popup', '[class]': 'computedClass()' },
})
class ColorPickerPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(colorPickerPopupClassName, this.userClass()))
}

/** `<button uiColorPickerClose>`: the outline variant at size sm; "Done" unless it has content. */
@Component({
  selector: '[uiColorPickerClose]',
  hostDirectives: [
    {
      directive: ColorPickerClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-close', '[class]': 'computedClass()' },
  template: `<ng-content>Done</ng-content>`,
})
class ColorPickerClose {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      colorPickerCloseClassName,
      this.userClass(),
    ),
  )
}

/** `uiColorPickerArea` */
@Directive({
  selector: '[uiColorPickerArea]',
  hostDirectives: [
    {
      directive: ColorPickerAreaPrimitive,
      inputs: [
        'xChannel',
        'yChannel',
        'xStep',
        'yStep',
        'xLargeStep',
        'yLargeStep',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'color-picker-area', '[class]': 'computedClass()' },
})
class ColorPickerArea {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(colorPickerAreaClassName, this.userClass()))
}

/** `uiColorPickerAreaThumb` */
@Directive({
  selector: '[uiColorPickerAreaThumb]',
  hostDirectives: [
    {
      directive: ColorPickerAreaThumbPrimitive,
      inputs: ['getAriaValueText', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-area-thumb', '[class]': 'computedClass()' },
})
class ColorPickerAreaThumb {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorPickerAreaThumbClassName, this.userClass()),
  )
}

/** `uiColorPickerChannelSlider` */
@Directive({
  selector: '[uiColorPickerChannelSlider]',
  hostDirectives: [
    {
      directive: ColorPickerChannelSliderPrimitive,
      inputs: ['channel', 'orientation', 'step', 'largeStep', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-channel-slider', '[class]': 'computedClass()' },
})
class ColorPickerChannelSlider {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorPickerChannelSliderClassName, this.userClass()),
  )
}

/** `uiColorPickerChannelSliderThumb` */
@Directive({
  selector: '[uiColorPickerChannelSliderThumb]',
  hostDirectives: [
    {
      directive: ColorPickerChannelSliderThumbPrimitive,
      inputs: ['getAriaValueText', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-channel-slider-thumb', '[class]': 'computedClass()' },
})
class ColorPickerChannelSliderThumb {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorPickerChannelSliderThumbClassName, this.userClass()),
  )
}

/** `uiColorPickerWheel` */
@Directive({
  selector: '[uiColorPickerWheel]',
  hostDirectives: [
    { directive: ColorPickerWheelPrimitive, inputs: ['step', 'largeStep', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'color-picker-wheel', '[class]': 'computedClass()' },
})
class ColorPickerWheel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(colorPickerWheelClassName, this.userClass()))
}

/** `uiColorPickerWheelThumb` */
@Directive({
  selector: '[uiColorPickerWheelThumb]',
  hostDirectives: [{ directive: ColorPickerWheelThumbPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'color-picker-wheel-thumb', '[class]': 'computedClass()' },
})
class ColorPickerWheelThumb {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorPickerWheelThumbClassName, this.userClass()),
  )
}

/** `uiColorPickerInput` */
@Directive({
  selector: '[uiColorPickerInput]',
  hostDirectives: [
    { directive: ColorPickerInputPrimitive, inputs: ['format', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'color-picker-input', '[class]': 'computedClass()' },
})
class ColorPickerInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(colorPickerInputClassName, this.userClass()))
}

/** `uiColorPickerChannelInput` */
@Directive({
  selector: '[uiColorPickerChannelInput]',
  hostDirectives: [
    {
      directive: ColorPickerChannelInputPrimitive,
      inputs: ['channel', 'step', 'largeStep', 'smallStep', 'format', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-channel-input', '[class]': 'computedClass()' },
})
class ColorPickerChannelInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorPickerChannelInputClassName, this.userClass()),
  )
}

/** `uiColorPickerSwatch` */
@Directive({
  selector: '[uiColorPickerSwatch]',
  hostDirectives: [
    {
      directive: ColorPickerSwatchPrimitive,
      inputs: ['color', 'labels', 'getColorName', 'locale', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-swatch', '[class]': 'computedClass()' },
})
class ColorPickerSwatch {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorPickerSwatchClassName, this.userClass()),
  )
}

/** `uiColorPickerValue` */
@Directive({
  selector: '[uiColorPickerValue]',
  hostDirectives: [
    {
      directive: ColorPickerValuePrimitive,
      inputs: ['format', 'children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-value', '[class]': 'computedClass()' },
})
class ColorPickerValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(colorPickerValueClassName, this.userClass()))
}

/** `<button uiColorPickerEyeDropper>`: lucide's Pipette unless it has content of its own. */
@Component({
  selector: '[uiColorPickerEyeDropper]',
  hostDirectives: [
    {
      directive: ColorPickerEyeDropperPrimitive,
      inputs: ['nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-picker-eye-dropper', '[class]': 'computedClass()' },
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
      >
        <path
          d="m12 9-8.414 8.414A2 2 0 0 0 3 18.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 3.828 21h1.344a2 2 0 0 0 1.414-.586L15 12"
        />
        <path d="m18 9 .4.4a1 1 0 1 1-3 3l-3.8-3.8a1 1 0 1 1 3-3l.4.4 3.4-3.4a1 1 0 1 1 3 3z" />
        <path d="m2 22 .414-.414" />
      </svg>
    </ng-content>
  `,
})
class ColorPickerEyeDropper {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      colorPickerEyeDropperClassName,
      this.userClass(),
    ),
  )
}

export {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelInput,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerClose,
  ColorPickerEyeDropper,
  ColorPickerInput,
  ColorPickerPopup,
  ColorPickerPortal,
  ColorPickerPositioner,
  ColorPickerSwatch,
  ColorPickerTrigger,
  ColorPickerValue,
  ColorPickerWheel,
  ColorPickerWheelThumb,
}
