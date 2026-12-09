'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { selectParts } from '../root/SelectRoot'
import { SelectItemContext } from '../item/SelectItemContext'

const ItemText = selectParts.ItemText

/**
 * A text label of the select item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectItemText(props: SelectItemText.Props & React.RefAttributes<HTMLDivElement>) {
  if (React.useContext(SelectItemContext) === undefined) {
    throw new Error(
      'Base UI: SelectItemContext is missing. SelectItem parts must be placed within <Select.Item>.',
    )
  }
  return <ItemText {...props} />
}

export interface SelectItemTextState {}

export interface SelectItemTextProps extends BaseUIComponentProps<'div', SelectItemTextState> {}

export namespace SelectItemText {
  export type State = SelectItemTextState
  export type Props = SelectItemTextProps
}
