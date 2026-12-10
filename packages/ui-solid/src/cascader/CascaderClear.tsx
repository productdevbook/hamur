import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCascaderInstance } from './context'

/**
 * Empties the value. Place it outside the trigger. Renders nothing while the value is empty.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderClear(props: CascaderClearProps): JSX.Element {
  const instance = useCascaderInstance('Clear')
  if (!instance) return null
  return usePart(
    instance,
    'clear',
    merge(props, {
      get hasChildren() {
        return 'children' in props
      },
    }) as UsePartProps,
    'button',
  )
}

export interface CascaderClearState {
  /**
   * Whether the cascader is disabled or read-only.
   */
  disabled: boolean
}

export interface CascaderClearProps
  extends
    PartProps<CascaderClearState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace CascaderClear {
  export type State = CascaderClearState
  export type Props = CascaderClearProps
}
