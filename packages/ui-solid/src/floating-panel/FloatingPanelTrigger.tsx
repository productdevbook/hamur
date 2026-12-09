import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DialogTriggerProps } from '../dialog'
import { parts } from './FloatingPanelRoot'

/**
 * A button that opens the floating panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelTrigger<Payload = unknown>(
  props: DialogTriggerProps<Payload>,
): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}
