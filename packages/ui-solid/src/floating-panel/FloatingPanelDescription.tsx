import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DialogDescriptionProps } from '../dialog'
import { parts } from './FloatingPanelRoot'

/**
 * A paragraph with additional information about the floating panel.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelDescription(props: DialogDescriptionProps): JSX.Element {
  return createComponent(parts.Description, props as never)
}
