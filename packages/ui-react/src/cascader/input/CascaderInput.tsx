'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { NOOP } from '../../internals/noop'
import { CascaderPopupContext, useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'

/**
 * A text input that searches the cascader's paths. It keeps focus while the keys move the
 * highlight through the columns, named by `aria-activedescendant`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderInput = withCascaderRoot(
  'Input',
  function CascaderInput(componentProps: CascaderInput.Props) {
    const inPopup = React.useContext(CascaderPopupContext)
    // The slot's `input` event sets the text; React wants a handler beside the controlled `value`.
    const props = { ...componentProps, inPopup, onChange: componentProps.onChange ?? NOOP }
    return usePart(useCascaderInstance(), 'input', props as UsePartProps, 'input')
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface CascaderInputState {
  /**
   * Whether the cascader is disabled.
   */
  disabled: boolean
  /**
   * Whether the popup is open.
   */
  open: boolean
}

export interface CascaderInputProps extends BaseUIComponentProps<'input', CascaderInputState> {}

export namespace CascaderInput {
  export type State = CascaderInputState
  export type Props = CascaderInputProps
}
