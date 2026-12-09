import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DialogCloseProps } from '../dialog'
import { parts } from './FloatingPanelRoot'

/**
 * A button that closes the floating panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelClose(props: DialogCloseProps): JSX.Element {
  return createComponent(parts.Close, props as never)
}
