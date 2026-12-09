import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { CASCADER_ICON } from '@hamur/ui-dom/cascader'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCascaderInstance } from './context'

/**
 * An icon that shows the trigger opens a popup. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderIcon(props: CascaderIconProps): JSX.Element {
  const instance = useCascaderInstance('Icon')
  if (!instance) return null
  return usePart(
    instance,
    'icon',
    merge(props, {
      get children() {
        return props.children ?? CASCADER_ICON
      },
    }) as UsePartProps,
    'span',
  )
}

export interface CascaderIconState {
  /**
   * Whether the popup is open.
   */
  open: boolean
  /**
   * Whether the cascader is disabled.
   */
  disabled: boolean
}

export interface CascaderIconProps
  extends
    PartProps<CascaderIconState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CascaderIcon {
  export type State = CascaderIconState
  export type Props = CascaderIconProps
}
