'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { NOOP } from '../../internals/noop'
import { useTreeSelectInstance } from '../root/TreeSelectRoot'

/**
 * A text input that filters the tree. It keeps focus while the keys move the highlight through
 * the tree, named by `aria-activedescendant`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectInput = function TreeSelectInput(componentProps: TreeSelectInput.Props) {
  // The slot's `input` event sets the text; React wants a handler beside the controlled `value`.
  const props = { ...componentProps, onChange: componentProps.onChange ?? NOOP }
  return usePart(useTreeSelectInstance(), 'input', props as UsePartProps, 'input')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TreeSelectInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface TreeSelectInputState {
  /**
   * Whether the tree select is disabled.
   */
  disabled: boolean
  /**
   * Whether the popup is open.
   */
  open: boolean
}

export interface TreeSelectInputProps extends BaseUIComponentProps<'input', TreeSelectInputState> {}

export namespace TreeSelectInput {
  export type State = TreeSelectInputState
  export type Props = TreeSelectInputProps
}
