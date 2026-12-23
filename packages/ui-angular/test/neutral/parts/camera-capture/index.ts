import {
  CameraCaptureCaptureTrigger,
  CameraCaptureConfirmTrigger,
  CameraCaptureDeviceSelect,
  CameraCaptureErrorMessage,
  CameraCapturePreview,
  CameraCaptureRetakeTrigger,
  CameraCaptureRoot,
  CameraCaptureStartTrigger,
  CameraCaptureStopTrigger,
  CameraCaptureVideo,
} from '../../../../src/camera-capture'
import type { PartDef } from '../../renderer'

export const CameraCapture = {
  Root: {
    kind: 'part',
    directive: CameraCaptureRoot,
    tag: 'div',
    outputs: {
      onDeviceIdChange: ['deviceIdChange', (event) => [event.deviceId, event.details]],
      onCapture: ['capture', (event) => [event.value, event.details]],
      onStatusChange: ['statusChange', (event) => [event.value, event.details]],
      onError: ['error', (event) => [event.value, event.details]],
      onDetect: ['detect', (event) => [event.value]],
    },
  } satisfies PartDef,
  Video: {
    kind: 'part',
    directive: CameraCaptureVideo,
    tag: 'video',
    outputs: {},
  } satisfies PartDef,
  Preview: {
    kind: 'part',
    directive: CameraCapturePreview,
    tag: 'img',
    outputs: {},
  } satisfies PartDef,
  StartTrigger: {
    kind: 'part',
    directive: CameraCaptureStartTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  CaptureTrigger: {
    kind: 'part',
    directive: CameraCaptureCaptureTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  RetakeTrigger: {
    kind: 'part',
    directive: CameraCaptureRetakeTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  ConfirmTrigger: {
    kind: 'part',
    directive: CameraCaptureConfirmTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  StopTrigger: {
    kind: 'part',
    directive: CameraCaptureStopTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  DeviceSelect: {
    kind: 'part',
    directive: CameraCaptureDeviceSelect,
    tag: 'select',
    outputs: {},
  } satisfies PartDef,
  ErrorMessage: {
    kind: 'part',
    directive: CameraCaptureErrorMessage,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
