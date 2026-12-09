import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTreeSelectInstance } from './context'

/**
 * A text input that filters the tree. It keeps focus while the keys move the highlight through
 * the tree, named by `aria-activedescendant`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectInput(props: TreeSelectInputProps): JSX.Element {
  return usePart(useTreeSelectInstance(), 'input', props as UsePartProps, 'input')
}

export interface TreeSelectInputState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the popup is open.
   */
  open: boolean
}

export interface TreeSelectInputProps
  extends
    PartProps<TreeSelectInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreeSelectInput {
  export type State = TreeSelectInputState
  export type Props = TreeSelectInputProps
}
