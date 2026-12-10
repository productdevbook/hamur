import { createComponent, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SearchFieldRoot'

/**
 * A button that clears the field and returns focus to the input. Rendered while there is
 * something to clear, out of the tab order unless `tabIndex` is given.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export function SearchFieldClear(props: SearchFieldClearProps): JSX.Element {
  // The type is always `button`.
  return createComponent(
    parts.Clear,
    omit(props as Record<string, unknown>, 'type', 'form') as never,
  )
}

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
    PartProps<SearchFieldClearState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'type' | 'disabled' | 'form'
    > {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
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
