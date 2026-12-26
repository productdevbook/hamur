'use client'

import type { VariantProps } from 'class-variance-authority'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-react/camera-capture'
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

function CameraCapture({ className, ...props }: CameraCapturePrimitive.Root.Props) {
  return (
    <CameraCapturePrimitive.Root
      data-slot="camera-capture"
      className={cn(cameraCaptureClassName, className)}
      {...props}
    />
  )
}

function CameraCaptureVideo({ className, ...props }: CameraCapturePrimitive.Video.Props) {
  return (
    <CameraCapturePrimitive.Video
      data-slot="camera-capture-video"
      className={cn(cameraCaptureVideoClassName, className)}
      {...props}
    />
  )
}

function CameraCapturePreview({ className, ...props }: CameraCapturePrimitive.Preview.Props) {
  return (
    <CameraCapturePrimitive.Preview
      data-slot="camera-capture-preview"
      className={cn(cameraCapturePreviewClassName, className)}
      {...props}
    />
  )
}

function CameraCaptureStartTrigger({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: CameraCapturePrimitive.StartTrigger.Props & ButtonVariants) {
  return (
    <CameraCapturePrimitive.StartTrigger
      data-slot="camera-capture-start-trigger"
      className={cn(
        buttonVariants({ variant, size }),
        cameraCaptureStartTriggerClassName,
        className,
      )}
      {...props}
    />
  )
}

function CameraCaptureCaptureTrigger({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: CameraCapturePrimitive.CaptureTrigger.Props & ButtonVariants) {
  return (
    <CameraCapturePrimitive.CaptureTrigger
      data-slot="camera-capture-capture-trigger"
      className={cn(
        buttonVariants({ variant, size }),
        cameraCaptureCaptureTriggerClassName,
        className,
      )}
      {...props}
    />
  )
}

function CameraCaptureConfirmTrigger({
  className,
  variant = 'default',
  size = 'sm',
  ...props
}: CameraCapturePrimitive.ConfirmTrigger.Props & ButtonVariants) {
  return (
    <CameraCapturePrimitive.ConfirmTrigger
      data-slot="camera-capture-confirm-trigger"
      className={cn(
        buttonVariants({ variant, size }),
        cameraCaptureConfirmTriggerClassName,
        className,
      )}
      {...props}
    />
  )
}

function CameraCaptureRetakeTrigger({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: CameraCapturePrimitive.RetakeTrigger.Props & ButtonVariants) {
  return (
    <CameraCapturePrimitive.RetakeTrigger
      data-slot="camera-capture-retake-trigger"
      className={cn(
        buttonVariants({ variant, size }),
        cameraCaptureRetakeTriggerClassName,
        className,
      )}
      {...props}
    />
  )
}

function CameraCaptureStopTrigger({
  className,
  variant = 'outline',
  size = 'sm',
  ...props
}: CameraCapturePrimitive.StopTrigger.Props & ButtonVariants) {
  return (
    <CameraCapturePrimitive.StopTrigger
      data-slot="camera-capture-stop-trigger"
      className={cn(
        buttonVariants({ variant, size }),
        cameraCaptureStopTriggerClassName,
        className,
      )}
      {...props}
    />
  )
}

function CameraCaptureDeviceSelect({
  className,
  ...props
}: CameraCapturePrimitive.DeviceSelect.Props) {
  return (
    <CameraCapturePrimitive.DeviceSelect
      data-slot="camera-capture-device-select"
      className={cn(cameraCaptureDeviceSelectClassName, className)}
      {...props}
    />
  )
}

function CameraCaptureErrorMessage({
  className,
  ...props
}: CameraCapturePrimitive.ErrorMessage.Props) {
  return (
    <CameraCapturePrimitive.ErrorMessage
      data-slot="camera-capture-error-message"
      className={cn(cameraCaptureErrorMessageClassName, className)}
      {...props}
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
