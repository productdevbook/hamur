import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { tooltipProviderPrimitive, tooltipProviderTags } from '@hamur/ui-dom/tooltip'
import { createParts } from '../internals/primitive'

const Provider = createParts(tooltipProviderPrimitive, tooltipProviderTags).Root

export interface TooltipProviderProps {
  /** How long to wait before opening a tooltip, in milliseconds. */
  delay?: number | undefined
  /** How long to wait before closing a tooltip, in milliseconds. */
  closeDelay?: number | undefined
  /**
   * Another tooltip will open instantly if the previous tooltip is closed within this timeout,
   * in milliseconds.
   * @default 400
   */
  timeout?: number | undefined
  children?: JSX.Element
}

/**
 * Provides a shared delay for tooltips within a group.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipProvider(props: TooltipProviderProps): JSX.Element {
  return createComponent(Provider, props as never)
}
