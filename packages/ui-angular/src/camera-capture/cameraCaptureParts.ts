import { ElementRef, effect, inject, untracked } from '@angular/core'
import type { CameraCaptureMirror } from '@hamur/ui-core'
import {
  cameraCapturePrimitive,
  getCameraCaptureDevices,
  getCameraCaptureErrorText,
} from '@hamur/ui-dom/camera-capture'
import { getClipboardTriggerText } from '@hamur/ui-dom/clipboard'
import type { CameraCaptureOptions, CameraCaptureView } from '@hamur/ui-dom/camera-capture'
import { useContent } from '../internals/content'
import { appendNodes } from '../internals/dom'
import { derived, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectAddedPart } from '../live-announcer/addedPart'
import { useOwnContent } from '../file-upload/shared'

export const toMirror = (value: unknown): CameraCaptureMirror =>
  value == null || value === 'auto' ? 'auto' : value !== false && value !== 'false'

const statuses = new WeakMap<HTMLElement, HTMLElement>()

const injectHost = <T extends HTMLElement = HTMLElement>() =>
  inject<ElementRef<T>>(ElementRef).nativeElement

/** The names the template gave: they replace the part's own, `aria-labelledby` may be bound. */
function injectNaming() {
  const labelledBy = useObservedAttribute(injectHost(), 'aria-labelledby')
  return (authored: Record<string, string> = {}) => ({
    'aria-label': authored['aria-label'],
    'aria-labelledby': labelledBy() ?? authored['aria-labelledby'],
  })
}

export function injectCameraCaptureRoot(_owner?: object): PartHooks {
  statuses.set(injectHost(), injectAddedPart(injectRoot(cameraCapturePrimitive), 'status'))
  return { props: injectNaming() }
}

/** The status region is the root's last child, after the template's content. */
export const appendCameraCaptureStatus = (host: HTMLElement) =>
  appendNodes(host, statuses.get(host)!)

export function injectCameraCaptureVideo(_owner?: object): PartHooks {
  return { props: injectNaming() }
}

export function injectCameraCaptureTrigger(_owner?: object): PartHooks {
  const host = injectHost()
  const naming = injectNaming()
  return { props: (authored) => ({ text: getClipboardTriggerText(host), ...naming(authored) }) }
}

/** Writes an `option` per camera unless the template gave the select its own. */
export function injectCameraCaptureDeviceSelect(_owner?: object): PartHooks {
  const view = derived(injectRoot(cameraCapturePrimitive), (instance, tracker) => {
    const { state, options } = instance.view(tracker)
    const current = state as CameraCaptureView
    return {
      devices: current.devices,
      labels: (options as CameraCaptureOptions).labels,
      selected: current.activeDeviceId ?? current.deviceId ?? '',
    }
  })
  const host = injectHost<HTMLSelectElement>()
  let ownOptions: boolean | undefined
  effect(() => {
    const { devices, labels, selected } = view().value
    untracked(() => {
      ownOptions ??= host.childNodes.length > 0
      if (!ownOptions) {
        // The server DOM has no `replaceChildren`.
        while (host.firstChild) host.removeChild(host.firstChild)
        for (const each of getCameraCaptureDevices(
          { devices } as CameraCaptureView,
          { labels } as CameraCaptureOptions,
        )) {
          const option = host.ownerDocument.createElement('option')
          option.value = each.value
          option.textContent = each.label
          if (each.value === selected) option.setAttribute('selected', '')
          host.appendChild(option)
        }
      }
      host.value = selected
    })
  })
  const naming = injectNaming()
  // The selection is the element's; a `value` attribute on a select means nothing.
  return { props: naming, attrs: () => ({ value: undefined }) }
}

export function injectCameraCaptureErrorMessage(_owner?: object): PartHooks {
  const view = derived(injectRoot(cameraCapturePrimitive), (instance, tracker) => {
    const { state, options } = instance.view(tracker)
    return getCameraCaptureErrorText(state as CameraCaptureView, options as CameraCaptureOptions)
  })
  const host = injectHost()
  const ownContent = useOwnContent(host)
  useContent(
    host,
    () => view().value ?? '',
    () => !ownContent(),
  )
  return {}
}
