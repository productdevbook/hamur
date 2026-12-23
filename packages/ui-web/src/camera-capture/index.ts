import {
  cameraCapturePrimitive,
  cameraCaptureTags,
  getCameraCaptureDevices,
  getCameraCaptureErrorText,
} from '@hamur/ui-dom/camera-capture'
import type { CameraCaptureOptions, CameraCaptureView } from '@hamur/ui-dom/camera-capture'
import { authorLabels, authorNamed } from '../internals/labels'
import { changeEvents, namedByText, ownParts } from '../internals/own-parts'
import { attributeOption } from '../internals/own-parts'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

export type {
  CameraCaptureActions,
  CameraCaptureCaptureEventDetails,
  CameraCaptureDetector,
  CameraCaptureStatusChangeEventDetails,
} from '@hamur/ui-dom/camera-capture'
export type {
  CameraCaptureCode,
  CameraCaptureError,
  CameraCaptureLabels,
  CameraCaptureStatus,
} from '@hamur/ui-core'

/** The names the author wrote on an element of the part replace the part's own. */
const named: PartHooks = {
  options(host) {
    const labelledBy = authorLabels(host.firstElementChild ?? host)['aria-labelledby']
    return labelledBy ? { 'aria-labelledby': labelledBy } : {}
  },
  attrs(attrs, _, target) {
    const label = authorLabels(target)['aria-label']
    return label ? { ...attrs, 'aria-label': label } : attrs
  },
}

const rootNamed: PartHooks = {
  ...named,
  options(host) {
    const labelledBy = authorLabels(host)['aria-labelledby']
    return labelledBy ? { 'aria-labelledby': labelledBy } : {}
  },
}

const trigger: PartHooks = {
  ...authorNamed,
  options: (host) => ({ ...namedByText.options!(host), ...authorNamed.options!(host) }),
}

/** One `<option>` per camera unless the author wrote them, and the chosen camera selected. */
const deviceSelect: PartHooks = {
  ...named,
  rebind: true,
  // The select's value is the property the bind sets; an attribute would be a stray one.
  attrs(attrs, instance, target) {
    const { value: _value, ...rest } = attrs
    return named.attrs!(rest, instance, target)
  },
  bind(element, instance) {
    const select = element as HTMLSelectElement
    const own = select.firstElementChild !== null
    const added: HTMLOptionElement[] = []
    const stop = instance.watch((tracker) => {
      const view = instance.view(tracker)
      const state = view.state as unknown as CameraCaptureView
      const devices = getCameraCaptureDevices(state, view.options as CameraCaptureOptions)
      const selected = state.activeDeviceId ?? state.deviceId ?? ''
      if (!own) {
        const key = JSON.stringify(devices)
        const shown = JSON.stringify(
          added.map(({ value, textContent }) => ({ value, label: textContent })),
        )
        if (key !== shown) {
          for (const option of added.splice(0)) option.remove()
          for (const { value, label } of devices) {
            const option = select.ownerDocument.createElement('option')
            option.value = value
            option.textContent = label
            added.push(option)
          }
          select.append(...added)
        }
      }
      select.value = selected
    })
    return () => {
      stop()
      for (const option of added) option.remove()
    }
  },
}

const parts = defineParts(cameraCapturePrimitive, cameraCaptureTags, {
  parts: {
    root: {
      ...rootNamed,
      bind: ownParts('camera-capture', [], ['status']).bind,
      options: (host) => ({
        ...rootNamed.options!(host),
        ...changeEvents('onStatusChange', 'onCapture')(host),
        ...attributeOption('mirror', 'mirror', (text) =>
          text === 'auto' ? 'auto' : text !== 'false',
        )(host),
      }),
    },
    video: named,
    startTrigger: trigger,
    captureTrigger: trigger,
    retakeTrigger: trigger,
    confirmTrigger: trigger,
    stopTrigger: trigger,
    deviceSelect,
    errorMessage: fallbackText(
      ({ state, options }) => getCameraCaptureErrorText(state, options) ?? null,
    ),
  },
})

/**
 * Takes a photo with the camera: `<hamur-camera-capture>` and its parts; it adds its status region
 * as its last child. Write a `<video>` in the Video, an `<img>` in the Preview, a `<button>` in each
 * Trigger and a `<select>` in the DeviceSelect.
 */
export const CameraCapture = {
  Root: parts.Root,
  Video: parts.Video,
  Preview: parts.Preview,
  StartTrigger: parts.StartTrigger,
  CaptureTrigger: parts.CaptureTrigger,
  RetakeTrigger: parts.RetakeTrigger,
  ConfirmTrigger: parts.ConfirmTrigger,
  StopTrigger: parts.StopTrigger,
  DeviceSelect: parts.DeviceSelect,
  ErrorMessage: parts.ErrorMessage,
}
