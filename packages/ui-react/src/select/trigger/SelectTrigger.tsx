'use client'
import * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { Side } from '../../internals/useAnchorPositioning'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import { selectParts } from '../root/SelectRoot'
import { useSelectInstance } from '../root/useSelectInstance'

const Trigger = selectParts.Trigger

/**
 * A button that opens the select popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectTrigger(props: SelectTrigger.Props & React.RefAttributes<HTMLButtonElement>) {
  useSelectInstance()
  useLabelableId({ id: props.id })
  return <Trigger {...props} />
}

export interface SelectTriggerState extends FieldRootState {
  /**
   * Whether the select popup is currently open.
   */
  open: boolean
  /**
   * Whether the select popup is readonly.
   */
  readOnly: boolean
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * The value of the currently selected item.
   */
  value: any
  /**
   * Whether the select doesn't have a value.
   */
  placeholder: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface SelectTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SelectTriggerState> {
  children?: React.ReactNode
  /**
   * Whether the component should ignore user interaction.
   */
  disabled?: boolean | undefined
}

export namespace SelectTrigger {
  export type State = SelectTriggerState
  export type Props = SelectTriggerProps
}
