import {
  For,
  createComponent,
  createMemo,
  createRenderEffect,
  merge,
  omit,
  untrack,
} from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type { CameraCaptureError, CameraCaptureStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { getCameraCaptureDevices } from '@hamur/ui-dom/camera-capture'
import type { CameraCaptureOptions, CameraCaptureView } from '@hamur/ui-dom/camera-capture'
import { useSelect } from '../internals/primitive'
import { cameraCaptureParts, useCameraCaptureInstance } from './CameraCaptureRoot'

// The `selected` attribute, on the server and in the browser: the `value` of the `select` is set
// before its options exist on the first render, and Solid sets `selected` as a property only.
function DeviceOption(props: { value: string; label: string; selected: () => boolean }) {
  let option: HTMLOptionElement | undefined
  createRenderEffect(props.selected, (selected) => {
    option?.toggleAttribute('selected', selected)
  })
  return (
    <option
      ref={(element) => {
        option = element
        option.toggleAttribute('selected', untrack(props.selected))
      }}
      value={props.value}
      {...(isServer ? { selected: props.selected() } : {})}
    >
      {props.label}
    </option>
  )
}

/**
 * Chooses the camera. Rendered once the camera has run and there is more than one.
 * Renders a `<select>` element with an `<option>` per camera.
 */
export function CameraCaptureDeviceSelect(props: CameraCaptureDeviceSelectProps): JSX.Element {
  const instance = useCameraCaptureInstance()
  const devices = useSelect(instance, (state: CameraCaptureView) => state.devices)
  const labels = useSelect(instance, (_, options: CameraCaptureOptions) => options.labels)
  const selected = useSelect(
    instance,
    (state: CameraCaptureView) => state.activeDeviceId ?? state.deviceId,
  )
  const options = createMemo(() =>
    getCameraCaptureDevices(
      { devices: devices() } as CameraCaptureView,
      { labels: labels() } as CameraCaptureOptions,
    ),
  )
  const children = createMemo(() => props.children)
  const own = merge(omit(props, 'children'), {
    get children() {
      const child = children()
      if (child !== undefined) return child
      return (
        <For each={options()} keyed={(option) => option.value}>
          {(option) => (
            <DeviceOption
              value={option().value}
              label={option().label}
              selected={() => option().value === selected()}
            />
          )}
        </For>
      )
    },
  })
  return createComponent(cameraCaptureParts.DeviceSelect, own as never)
}

export interface CameraCaptureDeviceSelectState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
  /** Whether the control cannot be used. */
  disabled: boolean
}

export interface CameraCaptureDeviceSelectProps
  extends
    PartProps<CameraCaptureDeviceSelectState>,
    Omit<JSX.SelectHTMLAttributes<HTMLSelectElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CameraCaptureDeviceSelect {
  export type State = CameraCaptureDeviceSelectState
  export type Props = CameraCaptureDeviceSelectProps
}
