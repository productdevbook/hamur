import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useComboboxInstance } from './store'

export interface ComboboxClearState {
  open: boolean
  disabled: boolean
  visible: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ComboboxClearProps extends PartProps<ComboboxClearState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component should remain mounted in the DOM when not visible.
   * @default false
   */
  keepMounted?: boolean | undefined
  [attribute: string]: any
}

const visibleOf = (state: { clearVisible: boolean }) => state.clearVisible

/**
 * Clears the value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxClear(props: ComboboxClearProps): JSX.Element {
  const instance = useComboboxInstance()
  const visible = useSelect(instance, visibleOf)
  const ref = { current: null as HTMLElement | null }
  // The exit of the button: it stays mounted until its exit animation ends.
  const { mounted, transitionStatus } = useMountTransition(visible, ref)
  return usePart(
    instance,
    'clear',
    merge(props, {
      get ref() {
        return [(element: HTMLElement) => (ref.current = element), props.ref]
      },
      get keepMounted() {
        return props.keepMounted || mounted()
      },
      get transitionStatus() {
        return transitionStatus()
      },
      get children() {
        return props.children ?? 'x'
      },
    }) as UsePartProps,
    'button',
  )
}
