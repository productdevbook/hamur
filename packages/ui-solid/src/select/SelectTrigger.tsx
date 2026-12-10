import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useLabelableId } from '../internals/field'
import { parts } from './SelectRoot'
import { useSelectInstance } from './store'

export interface SelectTriggerState extends FieldRootState {
  /** Whether the select popup is currently open. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** The value of the currently selected item. */
  value: any
  /** Whether the user should be unable to choose a different option from the select popup. */
  readOnly: boolean
  /** The side of the trigger the popup is placed on. */
  popupSide: string | null
  /** Whether the select doesn't have a value. */
  placeholder: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface SelectTriggerProps extends PartProps<SelectTriggerState> {
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that opens the select popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectTrigger(props: SelectTriggerProps): JSX.Element {
  useSelectInstance()
  useLabelableId({ id: () => props.id })
  return createComponent(parts.Trigger, props as never)
}
