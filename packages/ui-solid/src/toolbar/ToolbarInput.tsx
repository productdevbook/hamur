import { untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { withProps } from '../internals/withProps'
import { useToolbarItem } from './ToolbarRoot'
import type { ToolbarRootState } from './ToolbarRoot'

/**
 * A native input element that integrates with Toolbar keyboard navigation.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarInput(props: ToolbarInputProps): JSX.Element {
  // `defaultValue` sets the attribute: the shown value follows it until the user edits.
  const rest =
    untrack(() => props.defaultValue) === undefined
      ? props
      : withProps(
          props,
          {
            [isServer ? 'value' : 'prop:defaultValue']: {
              get: () => props.defaultValue,
              enumerable: true,
            },
          },
          'defaultValue',
        )
  return useToolbarItem('input', rest, 'input')
}

export interface ToolbarInputState extends ToolbarRootState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the component remains focusable when disabled.
   */
  focusable: boolean
}

export interface ToolbarInputProps
  extends
    PartProps<ToolbarInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {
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
}

export namespace ToolbarInput {
  export type State = ToolbarInputState
  export type Props = ToolbarInputProps
}
