'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { parts } from '../root/SearchFieldRoot'

/**
 * A button that clears the field and returns focus to the input. Rendered while there is
 * something to clear, out of the tab order unless `tabIndex` is given.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export const SearchFieldClear = function SearchFieldClear(props: SearchFieldClear.Props) {
  // The type is always `button`.
  const { type, form, ...rest } = props as SearchFieldClear.Props & {
    type?: unknown
    form?: unknown
  }
  return <parts.Clear {...(rest as object)} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<SearchFieldClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SearchFieldClearState {
  /**
   * Whether the clear button is shown: the field has something to clear and is not read-only.
   */
  visible: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the application is loading results.
   */
  loading: boolean
}

export interface SearchFieldClearProps
  extends
    NativeButtonProps,
    Omit<BaseUIComponentProps<'button', SearchFieldClearState>, 'type' | 'form' | 'disabled'> {
  /**
   * Whether the clear button stays mounted while there is nothing to clear, with `data-visible`
   * absent.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the clear button should ignore user interaction. Added to the Root's and the Field's
   * `disabled`.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace SearchFieldClear {
  export type State = SearchFieldClearState
  export type Props = SearchFieldClearProps
}
