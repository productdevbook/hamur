import { createContext, onSettled, useContext } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { TransferListSide } from '@hamur/ui-core'
import {
  transferListListPrimitive,
  transferListPrimitive,
} from '@hamur/ui-dom/transfer-list-primitive'
import type { TransferListApi } from '@hamur/ui-dom/transfer-list-primitive'
import { createPartContext } from '../internals/context'
import { useRootInstance } from '../internals/primitive'

/** The instance of the enclosing TransferList.Root. */
export const useTransferListInstance = () => useRootInstance(transferListPrimitive, 'TransferList')

/** The instance of the enclosing TransferList.List. */
export const useTransferListListInstance = () =>
  useRootInstance(transferListListPrimitive, 'TransferList')

/** What a Source or Target gives the parts inside it: its side and the ids it generated. */
export interface TransferListSideContext {
  readonly side: TransferListSide
  readonly listId: string | undefined
  readonly emptyId: string | undefined
  readonly labelId: string | undefined
}

export const TransferListSideContextProvider = createContext<TransferListSideContext | null>(null)

const FALLBACK: TransferListSideContext = {
  side: 'source',
  listId: undefined,
  emptyId: undefined,
  labelId: undefined,
}

/** The enclosing side; outside one the part warns and takes the source side, as before. */
export function useTransferListSideContext(part: string): TransferListSideContext {
  const context = useContext(TransferListSideContextProvider)
  const instance = useTransferListInstance()
  if (context === null) {
    onSettled(() => {
      ;(instance.api as unknown as TransferListApi).controller.warnPartOutsideSide(part)
    })
    return FALLBACK
  }
  return context
}

export interface TransferListItemIndexContext {
  readonly initial: number
  readonly index: Accessor<number>
}

export const TransferListItemIndexContextProvider =
  createContext<TransferListItemIndexContext | null>(null)

export function useTransferListItemIndexContext() {
  return useContext(TransferListItemIndexContextProvider)
}

/** The value of the enclosing TransferList.Item, as an accessor. */
const item = createPartContext<() => unknown>(
  'Base UI: TransferListItemContext is missing. TransferList item parts must be placed within ' +
    '<TransferList.Item>.',
)

export const TransferListItemValueContextProvider = item.Context
export const useTransferListItemValue = item.use
