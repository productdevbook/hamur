import { useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { toastPrimitive } from '@hamur/ui-dom/toast'
import { detachedInstance, instanceContext } from '../internals/primitive'
import { usePortalPart } from '../internals/primitive-popup'
import type { PartProps } from '../internals/primitive-popup'

export interface ToastPortalProps extends PartProps<Record<string, never>> {
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
  children?: JSX.Element
  [attribute: string]: any
}

/**
 * A portal element that moves the viewport to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastPortal(props: ToastPortalProps): JSX.Element {
  // Outside a provider the portal still renders, over an instance no toast is added to.
  const instance = useContext(instanceContext(toastPrimitive)) ?? detachedInstance(toastPrimitive)
  return usePortalPart(instance, props as never, 'div') as JSX.Element
}
