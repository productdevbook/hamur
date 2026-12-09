import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTreeSelectInstance } from './context'

/**
 * Empties the value. Place it outside the trigger.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectClear(props: TreeSelectClearProps): JSX.Element {
  return usePart(
    useTreeSelectInstance(),
    'clear',
    merge(props, {
      get hasChildren() {
        return 'children' in props
      },
    }) as UsePartProps,
    'button',
  )
}

export interface TreeSelectClearState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface TreeSelectClearProps
  extends
    PartProps<TreeSelectClearState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace TreeSelectClear {
  export type State = TreeSelectClearState
  export type Props = TreeSelectClearProps
}
