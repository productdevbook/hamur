import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TransferListSide, TransferListSideState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withState } from '../internals/state'
import { TransferListSideContextProvider, useTransferListInstance } from './context'
import type { TransferListSideContext } from './context'

/**
 * A Source or a Target: its part, and the ids of its List, Empty and Label for the parts inside.
 * The part is made before its content, so the Lists in it register their selections with the Root
 * before the Actions that follow are rendered on the server.
 */
export function TransferListSidePart(
  side: TransferListSide,
  props: PartProps<TransferListSideState> & Record<string, any>,
): JSX.Element {
  const instance = useTransferListInstance()
  const listId = useBaseUiId()
  const emptyId = useBaseUiId()
  const labelId = useBaseUiId()
  const context: TransferListSideContext = {
    side,
    get listId() {
      return listId()
    },
    get emptyId() {
      return emptyId()
    },
    get labelId() {
      return labelId()
    },
  }
  const own = merge(props, {
    children: (state: unknown) =>
      createComponent(TransferListSideContextProvider, {
        value: context,
        get children() {
          return withState(props.children, state)
        },
      }),
  })
  return usePart(instance, side, own as UsePartProps, 'div')
}
