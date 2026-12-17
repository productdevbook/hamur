import { createComponent, createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import {
  TreegridCheckboxContextProvider,
  useTreegridCellPart,
  useTreegridRowContext,
} from './context'

/**
 * The checkbox that selects its row; mixed for a parent whose descendants are partly checked
 * under `cascade`. A press or Space toggles the row; with Shift it selects the range from the
 * last toggled row. Not a tab stop: the row's Space does the same.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRowCheckbox(props: TreegridRowCheckboxProps): JSX.Element {
  const row = useTreegridRowContext('RowCheckbox')
  const checkbox = createMemo(() => ({
    kind: 'row' as const,
    row: row(),
    disabled: props.disabled ?? false,
  }))
  return createComponent(TreegridCheckboxContextProvider, {
    value: checkbox,
    get children() {
      return useTreegridCellPart('rowCheckbox', 'RowCheckbox', props, 'span', undefined, row)
    },
  })
}

export interface TreegridCheckboxState {
  /**
   * Whether the checkbox is ticked.
   */
  checked: boolean
  /**
   * Whether it is mixed: some but not all of the rows it stands for are selected.
   */
  indeterminate: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface TreegridRowCheckboxState extends TreegridCheckboxState {}

export interface TreegridRowCheckboxProps
  extends
    PartProps<TreegridRowCheckboxState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace TreegridRowCheckbox {
  export type State = TreegridRowCheckboxState
  export type Props = TreegridRowCheckboxProps
}
