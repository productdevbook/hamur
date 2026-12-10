import { Directive, computed, input } from '@angular/core'
import {
  ImageCropperArea as ImageCropperAreaPrimitive,
  ImageCropperGrid as ImageCropperGridPrimitive,
  ImageCropperHandle as ImageCropperHandlePrimitive,
  ImageCropperImage as ImageCropperImagePrimitive,
  ImageCropperRoot as ImageCropperRootPrimitive,
  ImageCropperStatus as ImageCropperStatusPrimitive,
  ImageCropperViewport as ImageCropperViewportPrimitive,
} from '@hamur/ui-angular/image-cropper'
import {
  imageCropperAreaClassName,
  imageCropperClassName,
  imageCropperGridClassName,
  imageCropperHandleClassName,
  imageCropperImageClassName,
  imageCropperViewportClassName,
} from '../../styles/image-cropper.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiImageCropper>` around the parts; the hidden input that submits the value follows it. */
@Directive({
  selector: '[uiImageCropper]',
  hostDirectives: [
    {
      directive: ImageCropperRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'zoom',
        'defaultZoom',
        'minZoom',
        'maxZoom',
        'zoomStep',
        'rotation',
        'defaultRotation',
        'flip',
        'defaultFlip',
        'aspectRatio',
        'shape',
        'fixedArea',
        'minWidth',
        'minHeight',
        'maxWidth',
        'maxHeight',
        'restrictToImage',
        'initialCoverage',
        'step',
        'largeStep',
        'wheelZoom',
        'pinchZoom',
        'disabled',
        'readOnly',
        'name',
        'labels',
        'locale',
        'actionsRef',
        'inputRef',
        'id',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'valueCommitted', 'zoomChange', 'rotationChange', 'flipChange'],
    },
  ],
  host: { 'data-slot': 'image-cropper', '[class]': 'computedClass()' },
})
class ImageCropper {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(imageCropperClassName, this.userClass()))
}

/** `<div uiImageCropperViewport>`, the box the image is fitted in, with padding for the Handles. */
@Directive({
  selector: '[uiImageCropperViewport]',
  hostDirectives: [{ directive: ImageCropperViewportPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'image-cropper-viewport', '[class]': 'computedClass()' },
})
class ImageCropperViewport {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(imageCropperViewportClassName, this.userClass()),
  )
}

/** `<img uiImageCropperImage [src]="photo" alt="…">`. */
@Directive({
  selector: '[uiImageCropperImage]',
  hostDirectives: [
    {
      directive: ImageCropperImagePrimitive,
      inputs: ['src', 'crossOrigin', 'referrerPolicy', 'className', 'styleFn'],
      outputs: ['loadingStatusChange'],
    },
  ],
  host: { 'data-slot': 'image-cropper-image', '[class]': 'computedClass()' },
})
class ImageCropperImage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(imageCropperImageClassName, this.userClass()),
  )
}

/** `<div uiImageCropperArea>`, the crop, in the document once the image is measured. */
@Directive({
  selector: '[uiImageCropperArea]',
  hostDirectives: [{ directive: ImageCropperAreaPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'image-cropper-area', '[class]': 'computedClass()' },
})
class ImageCropperArea {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(imageCropperAreaClassName, this.userClass()))
}

/** `<div uiImageCropperHandle position="top-left">` inside the Area. */
@Directive({
  selector: '[uiImageCropperHandle]',
  hostDirectives: [
    {
      directive: ImageCropperHandlePrimitive,
      inputs: ['position', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'image-cropper-handle', '[class]': 'computedClass()' },
})
class ImageCropperHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(imageCropperHandleClassName, this.userClass()),
  )
}

/** `<div uiImageCropperGrid>` inside the Area, drawn while the crop is dragged or resized. */
@Directive({
  selector: '[uiImageCropperGrid]',
  hostDirectives: [
    { directive: ImageCropperGridPrimitive, inputs: ['rows', 'columns', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'image-cropper-grid', '[class]': 'computedClass()' },
})
class ImageCropperGrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(imageCropperGridClassName, this.userClass()))
}

/** `<div uiImageCropperStatus>`, a visually hidden live region. */
@Directive({
  selector: '[uiImageCropperStatus]',
  hostDirectives: [{ directive: ImageCropperStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'image-cropper-status', '[class]': 'computedClass()' },
})
class ImageCropperStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

export {
  ImageCropper,
  ImageCropperArea,
  ImageCropperGrid,
  ImageCropperHandle,
  ImageCropperImage,
  ImageCropperStatus,
  ImageCropperViewport,
}
