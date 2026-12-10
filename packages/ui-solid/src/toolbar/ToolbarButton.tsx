import { merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { withProps } from '../internals/withProps'
import { useToolbarItem } from './ToolbarRoot'
import type { ToolbarRootState } from './ToolbarRoot'

/**
 * A button that can be used as-is or as a trigger for other components.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarButton(props: ToolbarButtonProps): JSX.Element {
  // A `render` (typically another Base UI component such as a menu trigger) gets `disabled` to
  // derive its own state. The default button gets none, so a focusable disabled button stays
  // hoverable for interactions like tooltips.
  const render = untrack(() => props.render)
  const own = render
    ? withProps(props, {
        render: {
          value: (rendered: Record<string, unknown>, state: { disabled?: boolean }) =>
            render(state.disabled ? merge(rendered, { disabled: true }) : rendered, state as never),
          enumerable: true,
        },
      })
    : props
  return useToolbarItem('button', own, 'button')
}

export interface ToolbarButtonState extends ToolbarRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the component remains focusable when disabled.
   */
  focusable: boolean
}

export interface ToolbarButtonProps
  extends
    PartProps<ToolbarButtonState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * When `true` the item is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * When `true` the item remains focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ToolbarButton {
  export type State = ToolbarButtonState
  export type Props = ToolbarButtonProps
}
