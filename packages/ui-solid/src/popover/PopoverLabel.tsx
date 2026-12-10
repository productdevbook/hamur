import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopoverRoot'

export interface PopoverLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A heading that labels the popover.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverTitle(props: PopoverLabelProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}

/**
 * A paragraph with additional information about the popover.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverDescription(props: PopoverLabelProps): JSX.Element {
  return createComponent(parts.Description, props as never)
}

export type PopoverTitleProps = PopoverLabelProps
export type PopoverDescriptionProps = PopoverLabelProps
