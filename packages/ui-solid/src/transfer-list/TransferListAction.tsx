import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TransferListActionName } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTransferListInstance } from './context'

/**
 * A button that moves items: the selection to the other List, every shown item, or the chosen
 * selection one place up or down. While its action does not apply it is `aria-disabled` and
 * keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Transfer List](https://base-ui.com/react/components/transfer-list)
 */
export function TransferListAction(props: TransferListActionProps): JSX.Element {
  const instance = useTransferListInstance()
  return usePart(
    instance,
    'action',
    merge(props, { key: createUniqueId() }) as UsePartProps,
    'button',
  )
}

export interface TransferListActionState {
  /**
   * The action the button performs.
   */
  action: TransferListActionName
  /**
   * Whether the action does not apply now.
   */
  disabled: boolean
}

export interface TransferListActionProps
  extends
    PartProps<TransferListActionState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * What the button does.
   */
  action: TransferListActionName
  /**
   * Whether the button stays focusable while its action does not apply.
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

export namespace TransferListAction {
  export type State = TransferListActionState
  export type Props = TransferListActionProps
}
