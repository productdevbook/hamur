'use client'
import * as React from 'react'
import type { TransferListSide } from '@hamur/ui-core'
import type { TransferListApi } from '@hamur/ui-dom/transfer-list-primitive'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { useTransferListInstance } from '../root/TransferListRoot'

/** What a Source or Target gives the parts inside it: its side and the ids it generated. */
export interface TransferListSideContext {
  side: TransferListSide
  listId: string | undefined
  emptyId: string | undefined
  labelId: string | undefined
}

export const TransferListSideContext = React.createContext<TransferListSideContext | undefined>(
  undefined,
)

const FALLBACK: TransferListSideContext = {
  side: 'source',
  listId: undefined,
  emptyId: undefined,
  labelId: undefined,
}

/** The enclosing side; outside one the part warns and takes the source side, as before. */
export function useTransferListSideContext(part: string) {
  const context = React.useContext(TransferListSideContext)
  const instance = useTransferListInstance()
  const outside = context === undefined
  useIsoLayoutEffect(() => {
    if (outside) {
      ;(instance.api as unknown as TransferListApi).controller.warnPartOutsideSide(part)
    }
  }, [instance, outside, part])
  return context ?? FALLBACK
}
