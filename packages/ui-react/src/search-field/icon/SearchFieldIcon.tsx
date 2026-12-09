'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { parts } from '../root/SearchFieldRoot'

/**
 * A decorative search icon, always mounted and hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export const SearchFieldIcon = parts.Icon as unknown as React.ForwardRefExoticComponent<
  Omit<SearchFieldIcon.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface SearchFieldIconState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the application is loading results.
   */
  loading: boolean
}

export interface SearchFieldIconProps extends BaseUIComponentProps<'span', SearchFieldIconState> {}

export namespace SearchFieldIcon {
  export type State = SearchFieldIconState
  export type Props = SearchFieldIconProps
}
