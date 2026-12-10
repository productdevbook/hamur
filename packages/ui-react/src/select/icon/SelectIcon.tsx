'use client'
import type * as React from 'react'
import { selectIconGlyph } from '@hamur/ui-dom/select'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelectInstance } from '../root/useSelectInstance'

/**
 * An icon that indicates that the trigger button opens a select popup.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectIcon(props: SelectIcon.Props & React.RefAttributes<HTMLSpanElement>) {
  const instance = useSelectInstance()
  return usePart(
    instance,
    'icon',
    { ...props, children: props.children ?? selectIconGlyph },
    'span',
  )
}

export interface SelectIconState {
  /**
   * Whether the select popup is currently open.
   */
  open: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface SelectIconProps extends BaseUIComponentProps<'span', SelectIconState> {}

export namespace SelectIcon {
  export type State = SelectIconState
  export type Props = SelectIconProps
}
