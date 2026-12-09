import { merge } from 'solid-js'
import { SelectScrollArrow } from './SelectScrollArrow'
import type { SelectScrollArrowProps, SelectScrollArrowState } from './SelectScrollArrow'

export type SelectScrollDownArrowState = SelectScrollArrowState
export type SelectScrollDownArrowProps = SelectScrollArrowProps

/**
 * An element that scrolls the select popup down when hovered. Does not render when using touch input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectScrollDownArrow(props: SelectScrollDownArrowProps) {
  return SelectScrollArrow(merge(props, { direction: 'down' as const }))
}
