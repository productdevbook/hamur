import { Directive, computed, input } from '@angular/core'
import {
  ImageCompareAfter as ImageCompareAfterPrimitive,
  ImageCompareBefore as ImageCompareBeforePrimitive,
  ImageCompareDivider as ImageCompareDividerPrimitive,
  ImageCompareHandle as ImageCompareHandlePrimitive,
  ImageCompareRoot as ImageCompareRootPrimitive,
} from '@hamur/ui-angular/image-compare'
import {
  imageCompareClassName,
  imageCompareDividerClassName,
  imageCompareHandleClassName,
  imageCompareLayerClassName,
} from '../../styles/image-compare.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiImageCompare]',
  hostDirectives: [
    {
      directive: ImageCompareRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'orientation',
        'step',
        'largeStep',
        'disabled',
        'moveOnHover',
        'locale',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted'],
    },
  ],
  host: { 'data-slot': 'image-compare', '[class]': 'computedClass()' },
})
class ImageCompare {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(imageCompareClassName, this.userClass()))
}

@Directive({
  selector: '[uiImageCompareBefore]',
  hostDirectives: [
    {
      directive: ImageCompareBeforePrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'image-compare-before', '[class]': 'computedClass()' },
})
class ImageCompareBefore {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(imageCompareLayerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiImageCompareAfter]',
  hostDirectives: [
    {
      directive: ImageCompareAfterPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'image-compare-after', '[class]': 'computedClass()' },
})
class ImageCompareAfter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(imageCompareLayerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiImageCompareDivider]',
  hostDirectives: [
    {
      directive: ImageCompareDividerPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'image-compare-divider', '[class]': 'computedClass()' },
})
class ImageCompareDivider {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(imageCompareDividerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiImageCompareHandle]',
  hostDirectives: [
    {
      directive: ImageCompareHandlePrimitive,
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
  host: { 'data-slot': 'image-compare-handle', '[class]': 'computedClass()' },
})
class ImageCompareHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(imageCompareHandleClassName, this.userClass()),
  )
}

export {
  ImageCompare,
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
}
