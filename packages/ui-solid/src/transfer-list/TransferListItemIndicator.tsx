import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isTransferListItemSelected } from '@hamur/ui-dom/transfer-list-primitive'
import { useDerived } from '../internals/derived'
import { useMountTransition } from '../internals/popups/valuePopup'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { ListboxItemIndicatorProps, ListboxItemIndicatorState } from '../listbox/ListboxParts'
import { useTransferListItemValue, useTransferListListInstance } from './context'

/**
 * Indicates whether the item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListItemIndicator(props: TransferListItemIndicatorProps): JSX.Element {
  const instance = useTransferListListInstance()
  const value = useTransferListItemValue()
  const selected = useDerived(instance, (state) => isTransferListItemSelected(state, value()))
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

export type TransferListItemIndicatorState = ListboxItemIndicatorState

export interface TransferListItemIndicatorProps extends ListboxItemIndicatorProps {
  /**
   * Whether to keep the HTML element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TransferListItemIndicator {
  export type State = TransferListItemIndicatorState
  export type Props = TransferListItemIndicatorProps
}
