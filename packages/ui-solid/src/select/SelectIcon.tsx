import { createComponent, merge } from 'solid-js'
import { selectIconGlyph } from '@hamur/ui-dom/select'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SelectRoot'

export interface SelectIconState {
  /** Whether the select popup is currently open. */
  open: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SelectIconProps extends PartProps<SelectIconState> {
  [attribute: string]: any
}

/**
 * An icon that indicates that the trigger button opens a select popup.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectIcon(props: SelectIconProps): JSX.Element {
  return createComponent(
    parts.Icon,
    merge(props, {
      get children() {
        return props.children ?? selectIconGlyph
      },
    }) as never,
  )
}
