import { createTextVNode, h } from 'vue'
import type { VNode } from 'vue'
import {
  cameraCapturePrimitive,
  cameraCaptureTags,
  getCameraCaptureDevices,
  getCameraCaptureErrorText,
} from '@hamur/ui-dom/camera-capture'
import type {
  CameraCaptureOptions,
  CameraCaptureView,
  CameraCaptureActions,
  CameraCaptureCaptureEventDetails,
  CameraCaptureDetector,
  CameraCaptureStatusChangeEventDetails,
} from '@hamur/ui-dom/camera-capture'
import type {
  CameraCaptureError,
  CameraCaptureFacingMode,
  CameraCaptureLabels,
  CameraCaptureStatus,
  CameraCaptureCaptureReason,
  CameraCaptureDeviceIdChangeReason,
  CameraCaptureStatusChangeReason,
  ChangeEventDetails,
} from '@hamur/ui-core'
import { hideLabelling, labelledLife, readLabelling } from '../labelledLife'
import { createBareParts, useOption } from '../primitive'
import type { Parts, PartLife } from '../primitive'

export type {
  CameraCaptureActions,
  CameraCaptureDetector,
  CameraCaptureLabels as CameraCaptureRootLabels,
}

export interface CameraCaptureRootState {
  /** Where the camera is. */
  status: CameraCaptureStatus
  /** Why it cannot be used, in `error`. */
  error: CameraCaptureError | null
  /** Whether the live picture is mirrored. */
  mirrored: boolean
  /** The side the camera faces, when it says. */
  facing: CameraCaptureFacingMode | null
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export interface CameraCaptureVideoState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  mirrored: boolean
  facing: CameraCaptureFacingMode | null
}
export interface CameraCapturePreviewState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
}
export interface CameraCaptureErrorMessageState extends CameraCapturePreviewState {}
export interface CameraCaptureStartTriggerState extends CameraCapturePreviewState {
  /** Whether the control cannot be used. */
  disabled: boolean
}
export interface CameraCaptureCaptureTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureRetakeTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureConfirmTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureStopTriggerState extends CameraCaptureStartTriggerState {}
export interface CameraCaptureDeviceSelectState extends CameraCaptureStartTriggerState {}

export type CameraCaptureRootStatusChangeEventReason = CameraCaptureStatusChangeReason
export type CameraCaptureRootStatusChangeEventDetails = CameraCaptureStatusChangeEventDetails
export type CameraCaptureRootCaptureEventReason = CameraCaptureCaptureReason
export type CameraCaptureRootCaptureEventDetails = CameraCaptureCaptureEventDetails
export type CameraCaptureRootDeviceIdChangeEventReason = CameraCaptureDeviceIdChangeReason
export type CameraCaptureRootDeviceIdChangeEventDetails =
  ChangeEventDetails<CameraCaptureRootDeviceIdChangeEventReason>

export const CameraCaptureRootDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  mirrored: 'data-mirrored',
  facing: 'data-facing',
} as const
export const CameraCaptureVideoDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  mirrored: 'data-mirrored',
  facing: 'data-facing',
} as const
export const CameraCapturePreviewDataAttributes = {
  status: 'data-status',
  error: 'data-error',
} as const
export const CameraCaptureStartTriggerDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  disabled: 'data-disabled',
} as const
export const CameraCaptureCaptureTriggerDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  disabled: 'data-disabled',
} as const
export const CameraCaptureRetakeTriggerDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  disabled: 'data-disabled',
} as const
export const CameraCaptureConfirmTriggerDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  disabled: 'data-disabled',
} as const
export const CameraCaptureStopTriggerDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  disabled: 'data-disabled',
} as const
export const CameraCaptureDeviceSelectDataAttributes = {
  status: 'data-status',
  error: 'data-error',
  disabled: 'data-disabled',
} as const
export const CameraCaptureErrorMessageDataAttributes = {
  status: 'data-status',
  error: 'data-error',
} as const
export const CameraCaptureRootCssVars = {
  aspectRatio: '--camera-capture-aspect-ratio',
} as const

const deviceSelectLife: PartLife = (instance, props, attrs, element, expose) => {
  const view = useOption(instance, (state, options) => ({
    devices: (state as CameraCaptureView).devices,
    selected: (state as CameraCaptureView).activeDeviceId ?? (state as CameraCaptureView).deviceId,
    labels: (options as CameraCaptureOptions).labels,
  }))
  const named = labelledLife()(instance, props, attrs, element, expose)!
  return {
    ...named,
    children: (slot) =>
      slot ??
      (() => {
        const { devices, selected, labels } = view.value
        return getCameraCaptureDevices(
          { devices } as CameraCaptureView,
          { labels } as CameraCaptureOptions,
        ).map(({ value, label }) =>
          h('option', { key: value, value, selected: value === selected }, label),
        )
      }),
  }
}

const errorMessageLife: PartLife = (instance) => {
  const text = useOption(instance, (state, options) =>
    getCameraCaptureErrorText(state as CameraCaptureView, options as CameraCaptureOptions),
  )
  return { children: (slot) => slot ?? (() => [createTextVNode(text.value)]) }
}

const parts: Parts<typeof cameraCapturePrimitive, typeof cameraCaptureTags> =
  /* @__PURE__ */ createBareParts(
    cameraCapturePrimitive,
    cameraCaptureTags,
    {
      props: {},
      setup: (_instance, _props, attrs) => ({
        attrs: hideLabelling,
        props: (props) => readLabelling(props, attrs),
        after: () => [],
        end: (): VNode[] => [h(parts.Status)],
      }),
    },
    {
      video: labelledLife(),
      startTrigger: labelledLife({ slot: 'startTrigger' }),
      captureTrigger: labelledLife({ slot: 'captureTrigger' }),
      retakeTrigger: labelledLife({ slot: 'retakeTrigger' }),
      confirmTrigger: labelledLife({ slot: 'confirmTrigger' }),
      stopTrigger: labelledLife({ slot: 'stopTrigger' }),
      deviceSelect: deviceSelectLife,
      errorMessage: errorMessageLife,
    },
  )

/**
 * Groups the parts and holds the camera from the request to the photo.
 * Renders a `<div>` element, with the status region as its last child.
 */
export const CameraCaptureRoot = parts.Root

/**
 * The live picture. Rendered while the camera starts and runs.
 * Renders a `<video>` element.
 */
export const CameraCaptureVideo = parts.Video

/**
 * The photo that was taken, as the live picture looked. Rendered until it is confirmed or
 * retaken.
 * Renders an `<img>` element.
 */
export const CameraCapturePreview = parts.Preview

/**
 * Requests the camera, and again after an error.
 * Renders a `<button>` element.
 */
export const CameraCaptureStartTrigger = parts.StartTrigger

/**
 * Takes a photo of the live picture.
 * Renders a `<button>` element.
 */
export const CameraCaptureCaptureTrigger = parts.CaptureTrigger

/**
 * Drops the photo and shows the live picture again.
 * Renders a `<button>` element.
 */
export const CameraCaptureRetakeTrigger = parts.RetakeTrigger

/**
 * Hands the photo to `onCapture` and turns the camera off.
 * Renders a `<button>` element.
 */
export const CameraCaptureConfirmTrigger = parts.ConfirmTrigger

/**
 * Turns the camera off, also while it is being requested.
 * Renders a `<button>` element.
 */
export const CameraCaptureStopTrigger = parts.StopTrigger

/**
 * Chooses the camera. Rendered once the camera has run and there is more than one.
 * Renders a `<select>` element with an `<option>` per camera.
 */
export const CameraCaptureDeviceSelect = parts.DeviceSelect

/**
 * Says why the camera cannot be used and what to do. Its children replace the text.
 * Rendered after an error.
 * Renders a `<div>` element.
 */
export const CameraCaptureErrorMessage = parts.ErrorMessage

export const CameraCapture = {
  Root: CameraCaptureRoot,
  Video: CameraCaptureVideo,
  Preview: CameraCapturePreview,
  StartTrigger: CameraCaptureStartTrigger,
  CaptureTrigger: CameraCaptureCaptureTrigger,
  RetakeTrigger: CameraCaptureRetakeTrigger,
  ConfirmTrigger: CameraCaptureConfirmTrigger,
  StopTrigger: CameraCaptureStopTrigger,
  DeviceSelect: CameraCaptureDeviceSelect,
  ErrorMessage: CameraCaptureErrorMessage,
}
