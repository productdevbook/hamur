import { omit } from 'solid-js'
import type { VariantProps } from 'class-variance-authority'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-solid/camera-capture'
import type {
  CameraCaptureCaptureTriggerProps,
  CameraCaptureConfirmTriggerProps,
  CameraCaptureDeviceSelectProps,
  CameraCaptureErrorMessageProps,
  CameraCapturePreviewProps,
  CameraCaptureRetakeTriggerProps,
  CameraCaptureRootProps,
  CameraCaptureStartTriggerProps,
  CameraCaptureStopTriggerProps,
  CameraCaptureVideoProps,
} from '@hamur/ui-solid/camera-capture'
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
} from '../styles/camera-capture.ts'
import { cn } from '../styles/utils.ts'
import { buttonVariants } from './button.tsx'

type ButtonVariants = VariantProps<typeof buttonVariants>

function CameraCapture(props: CameraCaptureRootProps) {
  const rest = omit(props, 'class')
  return (
    <CameraCapturePrimitive.Root
      data-slot="camera-capture"
      class={cn(cameraCaptureClassName, props.class)}
      {...rest}
    />
  )
}

function CameraCaptureVideo(props: CameraCaptureVideoProps) {
  const rest = omit(props, 'class')
  return (
    <CameraCapturePrimitive.Video
      data-slot="camera-capture-video"
      class={cn(cameraCaptureVideoClassName, props.class)}
      {...rest}
    />
  )
}

function CameraCapturePreview(props: CameraCapturePreviewProps) {
  const rest = omit(props, 'class')
  return (
    <CameraCapturePrimitive.Preview
      data-slot="camera-capture-preview"
      class={cn(cameraCapturePreviewClassName, props.class)}
      {...rest}
    />
  )
}

function CameraCaptureStartTrigger(props: CameraCaptureStartTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CameraCapturePrimitive.StartTrigger
      data-slot="camera-capture-start-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        cameraCaptureStartTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CameraCaptureCaptureTrigger(props: CameraCaptureCaptureTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CameraCapturePrimitive.CaptureTrigger
      data-slot="camera-capture-capture-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        cameraCaptureCaptureTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CameraCaptureConfirmTrigger(props: CameraCaptureConfirmTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CameraCapturePrimitive.ConfirmTrigger
      data-slot="camera-capture-confirm-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'default', size: props.size ?? 'sm' }),
        cameraCaptureConfirmTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CameraCaptureRetakeTrigger(props: CameraCaptureRetakeTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CameraCapturePrimitive.RetakeTrigger
      data-slot="camera-capture-retake-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        cameraCaptureRetakeTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CameraCaptureStopTrigger(props: CameraCaptureStopTriggerProps & ButtonVariants) {
  const rest = omit(props, 'class', 'variant', 'size')
  return (
    <CameraCapturePrimitive.StopTrigger
      data-slot="camera-capture-stop-trigger"
      class={cn(
        buttonVariants({ variant: props.variant ?? 'outline', size: props.size ?? 'sm' }),
        cameraCaptureStopTriggerClassName,
        props.class,
      )}
      {...rest}
    />
  )
}

function CameraCaptureDeviceSelect(props: CameraCaptureDeviceSelectProps) {
  const rest = omit(props, 'class')
  return (
    <CameraCapturePrimitive.DeviceSelect
      data-slot="camera-capture-device-select"
      class={cn(cameraCaptureDeviceSelectClassName, props.class)}
      {...rest}
    />
  )
}

function CameraCaptureErrorMessage(props: CameraCaptureErrorMessageProps) {
  const rest = omit(props, 'class')
  return (
    <CameraCapturePrimitive.ErrorMessage
      data-slot="camera-capture-error-message"
      class={cn(cameraCaptureErrorMessageClassName, props.class)}
      {...rest}
    />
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
