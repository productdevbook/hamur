import { createComponent, createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { TreegridCheckboxContextProvider, useTreegridKeyedPart } from './context'
import type { TreegridCheckboxState } from './TreegridRowCheckbox'

/**
 * The checkbox that selects every row, or clears them when all are selected; mixed while some
 * are. Disabled rows keep their state. Needs a `multiple` treegrid.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridSelectAllCheckbox(props: TreegridSelectAllCheckboxProps): JSX.Element {
  const checkbox = createMemo(() => ({
    kind: 'all' as const,
    disabled: props.disabled ?? false,
  }))
  return createComponent(TreegridCheckboxContextProvider, {
    value: checkbox,
    get children() {
      return useTreegridKeyedPart('selectAllCheckbox', props, 'span')
    },
  })
}

export interface TreegridSelectAllCheckboxState extends TreegridCheckboxState {}

export interface TreegridSelectAllCheckboxProps
  extends
    PartProps<TreegridSelectAllCheckboxState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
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

export namespace TreegridSelectAllCheckbox {
  export type State = TreegridSelectAllCheckboxState
  export type Props = TreegridSelectAllCheckboxProps
}
