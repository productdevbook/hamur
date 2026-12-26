import { Directive, computed, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  CameraCaptureRoot as CameraCaptureRootPrimitive,
  CameraCaptureVideo as CameraCaptureVideoPrimitive,
  CameraCapturePreview as CameraCapturePreviewPrimitive,
  CameraCaptureStartTrigger as CameraCaptureStartTriggerPrimitive,
  CameraCaptureCaptureTrigger as CameraCaptureCaptureTriggerPrimitive,
  CameraCaptureConfirmTrigger as CameraCaptureConfirmTriggerPrimitive,
  CameraCaptureRetakeTrigger as CameraCaptureRetakeTriggerPrimitive,
  CameraCaptureStopTrigger as CameraCaptureStopTriggerPrimitive,
  CameraCaptureDeviceSelect as CameraCaptureDeviceSelectPrimitive,
  CameraCaptureErrorMessage as CameraCaptureErrorMessagePrimitive,
} from '@hamur/ui-angular/camera-capture'
import {
  cameraCaptureCaptureTriggerClassName,
  cameraCaptureClassName,
  cameraCaptureConfirmTriggerClassName,
  cameraCaptureDeviceSelectClassName,
  cameraCaptureErrorMessageClassName,
  cameraCapturePreviewClassName,
  cameraCaptureRetakeTriggerClassName,
  cameraCaptureStartTriggerClassName,
  cameraCaptureStopTriggerClassName,
  cameraCaptureVideoClassName,
} from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiCameraCapture]',
  hostDirectives: [
    {
      directive: CameraCaptureRootPrimitive,
      inputs: [
        'facingMode',
        'deviceId',
        'defaultDeviceId',
        'constraints',
        'mirror',
        'mirrorCapture',
        'type',
        'quality',
        'fileName',
        'autoStart',
        'detector',
        'detectInterval',
        'disabled',
        'labels',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['deviceIdChange', 'capture', 'statusChange', 'error', 'detect'],
    },
  ],
  host: { 'data-slot': 'camera-capture', '[class]': 'computedClass()' },
})
class CameraCapture {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cameraCaptureClassName, this.userClass()))
}

@Directive({
  selector: '[uiCameraCaptureVideo]',
  hostDirectives: [{ directive: CameraCaptureVideoPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'camera-capture-video', '[class]': 'computedClass()' },
})
class CameraCaptureVideo {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(cameraCaptureVideoClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiCameraCapturePreview]',
  hostDirectives: [
    { directive: CameraCapturePreviewPrimitive, inputs: ['alt', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'camera-capture-preview', '[class]': 'computedClass()' },
})
class CameraCapturePreview {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(cameraCapturePreviewClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiCameraCaptureStartTrigger]',
  hostDirectives: [
    {
      directive: CameraCaptureStartTriggerPrimitive,
      inputs: ['keepMounted', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'camera-capture-start-trigger', '[class]': 'computedClass()' },
})
class CameraCaptureStartTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      cameraCaptureStartTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCameraCaptureCaptureTrigger]',
  hostDirectives: [
    {
      directive: CameraCaptureCaptureTriggerPrimitive,
      inputs: ['keepMounted', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'camera-capture-capture-trigger', '[class]': 'computedClass()' },
})
class CameraCaptureCaptureTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      cameraCaptureCaptureTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCameraCaptureConfirmTrigger]',
  hostDirectives: [
    {
      directive: CameraCaptureConfirmTriggerPrimitive,
      inputs: ['keepMounted', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'camera-capture-confirm-trigger', '[class]': 'computedClass()' },
})
class CameraCaptureConfirmTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      cameraCaptureConfirmTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCameraCaptureRetakeTrigger]',
  hostDirectives: [
    {
      directive: CameraCaptureRetakeTriggerPrimitive,
      inputs: ['keepMounted', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'camera-capture-retake-trigger', '[class]': 'computedClass()' },
})
class CameraCaptureRetakeTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      cameraCaptureRetakeTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCameraCaptureStopTrigger]',
  hostDirectives: [
    {
      directive: CameraCaptureStopTriggerPrimitive,
      inputs: ['keepMounted', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'camera-capture-stop-trigger', '[class]': 'computedClass()' },
})
class CameraCaptureStopTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      cameraCaptureStopTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiCameraCaptureDeviceSelect]',
  hostDirectives: [
    { directive: CameraCaptureDeviceSelectPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'camera-capture-device-select', '[class]': 'computedClass()' },
})
class CameraCaptureDeviceSelect {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(cameraCaptureDeviceSelectClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiCameraCaptureErrorMessage]',
  hostDirectives: [
    { directive: CameraCaptureErrorMessagePrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'camera-capture-error-message', '[class]': 'computedClass()' },
})
class CameraCaptureErrorMessage {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(cameraCaptureErrorMessageClassName, this.userClass()),
  )
}

export {
  CameraCapture,
  CameraCaptureCaptureTrigger,
  CameraCaptureConfirmTrigger,
  CameraCaptureDeviceSelect,
  CameraCaptureErrorMessage,
  CameraCapturePreview,
  CameraCaptureRetakeTrigger,
  CameraCaptureStartTrigger,
  CameraCaptureStopTrigger,
  CameraCaptureVideo,
}
