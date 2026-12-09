import { createMemo, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { comboboxKind, isComboboxValueSelected } from '@hamur/ui-dom/combobox-primitive'
import type { PartProps } from '../internals/Element'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useComboboxInstance, useComboboxItemValue } from './store'

export interface ComboboxItemIndicatorState {
  /** Whether the item is selected. */
  selected: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface ComboboxItemIndicatorProps extends PartProps<ComboboxItemIndicatorState> {
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
  [attribute: string]: any
}

const selectedValueOf = (state: any, options: any) => comboboxKind.selected(state, options)

/**
 * Indicates whether the item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxItemIndicator(props: ComboboxItemIndicatorProps): JSX.Element {
  const instance = useComboboxInstance()
  const value = useComboboxItemValue()
  const current = useSelect(instance, selectedValueOf)
  const selected = createMemo(() => {
    current()
    return isComboboxValueSelected(instance.state as never, instance.options as never, value())
  })
  const ref = { current: null as HTMLElement | null }
  const { mounted, transitionStatus } = useMountTransition(selected, ref)
  return usePart(
    instance,
    'itemIndicator',
    merge(props, {
      partKey: createUniqueId(),
      get ref() {
        return [(element: HTMLElement) => (ref.current = element), props.ref]
      },
      get value() {
        return value()
      },
      get keepMounted() {
        return props.keepMounted || mounted()
      },
      get transitionStatus() {
        return transitionStatus()
      },
      get children() {
        return props.children ?? '✔️'
      },
    }) as UsePartProps,
    'span',
  )
}
