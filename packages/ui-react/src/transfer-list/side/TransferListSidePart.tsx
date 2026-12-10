'use client'
import * as React from 'react'
import type { TransferListSide, TransferListSideState } from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useTransferListInstance } from '../root/TransferListRoot'
import { TransferListSideContext } from './TransferListSideContext'

/** A Source or a Target: its part, and the ids of its List, Empty and Label for the parts inside. */
export function TransferListSidePart(props: {
  side: TransferListSide
  componentProps: BaseUIComponentProps<'div', TransferListSideState> &
    React.RefAttributes<HTMLDivElement>
}) {
  const { side, componentProps } = props
  const instance = useTransferListInstance()
  const listId = useBaseUiId()
  const emptyId = useBaseUiId()
  const labelId = useBaseUiId()
  const context = React.useMemo(
    () => ({ side, listId, emptyId, labelId }),
    [side, listId, emptyId, labelId],
  )
  return (
    <TransferListSideContext.Provider value={context}>
      {usePart(instance, side, componentProps as UsePartProps, 'div')}
    </TransferListSideContext.Provider>
  )
}
