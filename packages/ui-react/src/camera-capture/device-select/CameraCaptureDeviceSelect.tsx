'use client'
import type * as React from 'react'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { getCameraCaptureDevices } from '@hamur/ui-dom/camera-capture'
import type { CameraCaptureOptions, CameraCaptureView } from '@hamur/ui-dom/camera-capture'
import { useSelect } from '../../internals/primitive'
import { cameraCaptureParts, useCameraCaptureInstance } from '../root/CameraCaptureRoot'

const Part = cameraCaptureParts.DeviceSelect as React.FC<CameraCaptureDeviceSelect.Props>

const devicesOf = (state: CameraCaptureView) => state.devices
const labelsOf = (_: unknown, options: CameraCaptureOptions) => options.labels

/**
 * Chooses the camera. Rendered once the camera has run and there is more than one.
 * Renders a `<select>` element with an `<option>` per camera.
 */
export function CameraCaptureDeviceSelect(componentProps: CameraCaptureDeviceSelect.Props) {
  const instance = useCameraCaptureInstance()
  const devices = useSelect(instance, devicesOf)
  const labels = useSelect(instance, labelsOf)
  const options = getCameraCaptureDevices(
    { devices } as CameraCaptureView,
    { labels } as CameraCaptureOptions,
  ).map(({ value, label }) => (
    <option key={value} value={value}>
      {label}
    </option>
  ))
  return <Part {...componentProps}>{componentProps.children ?? options}</Part>
}

export interface CameraCaptureDeviceSelectState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureDeviceSelectProps extends BaseUIComponentProps<
  'select',
  CameraCaptureDeviceSelectState
> {}

export namespace CameraCaptureDeviceSelect {
  export type State = CameraCaptureDeviceSelectState
  export type Props = CameraCaptureDeviceSelectProps
}
