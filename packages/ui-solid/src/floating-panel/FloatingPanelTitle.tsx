import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DialogTitleProps } from '../dialog'
import { parts } from './FloatingPanelRoot'

/**
 * A title that labels the floating panel.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelTitle(props: DialogTitleProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}
