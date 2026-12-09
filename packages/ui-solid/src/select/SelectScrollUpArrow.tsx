import { merge } from 'solid-js'
import { SelectScrollArrow } from './SelectScrollArrow'
import type { SelectScrollArrowProps, SelectScrollArrowState } from './SelectScrollArrow'

export type SelectScrollUpArrowState = SelectScrollArrowState
export type SelectScrollUpArrowProps = SelectScrollArrowProps

/**
 * An element that scrolls the select popup up when hovered. Does not render when using touch input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectScrollUpArrow(props: SelectScrollUpArrowProps) {
  return SelectScrollArrow(merge(props, { direction: 'up' as const }))
}
