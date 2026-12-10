'use client'
import * as React from 'react'
import { mergeDescribedBy, pickControlId } from '@hamur/ui-core'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import { useRefWithInit } from '@hamur/ui-utils/useRefWithInit'
import type { HTMLProps } from '../types'
import { useBaseUiId } from '../useBaseUiId'
import { LabelableContext, useLabelableContext } from './LabelableContext'

export const LabelableProvider: React.FC<LabelableProvider.Props> = function LabelableProvider(
  props,
) {
  const defaultId = useBaseUiId()

  const [controlIdState, setControlIdState] = React.useState<string | null | undefined>(defaultId)
  const [labelId, setLabelId] = React.useState<string | undefined>()
  const [messageIds, setMessageIds] = React.useState<string[]>([])

  // `undefined` only survives until the React 17 fallback id is assigned. Do not use `??`:
  // `null` deliberately suppresses `htmlFor`.
  const controlId = controlIdState === undefined ? defaultId : controlIdState

  const registrationsRef = useRefWithInit(() => new Map<symbol, string | null>())

  const { messageIds: parentMessageIds } = useLabelableContext()

  const registerControlId = useStableCallback(
    (source: symbol, nextId: string | null | undefined) => {
      const registrations = registrationsRef.current

      if (nextId === undefined) {
        registrations.delete(source)
      } else {
        registrations.set(source, nextId)
      }

      setControlIdState((prev) => pickControlId(registrations, prev))
    },
  )

  const resetControlId = useStableCallback(() => {
    if (registrationsRef.current.size === 0) {
      setControlIdState(defaultId)
    }
  })

  const getDescriptionProps = React.useCallback(
    (externalProps: HTMLProps) => {
      return mergeDescribedBy(externalProps, parentMessageIds, messageIds)
    },
    [parentMessageIds, messageIds],
  )

  const contextValue: LabelableContext = React.useMemo(
    () => ({
      controlId,
      registerControlId,
      resetControlId,
      labelId,
      setLabelId,
      messageIds,
      setMessageIds,
      getDescriptionProps,
    }),
    [
      controlId,
      registerControlId,
      resetControlId,
      labelId,
      setLabelId,
      messageIds,
      setMessageIds,
      getDescriptionProps,
    ],
  )

  return (
    <LabelableContext.Provider value={contextValue}>{props.children}</LabelableContext.Provider>
  )
}

export interface LabelableProviderState {}

export interface LabelableProviderProps {
  children?: React.ReactNode
}

export namespace LabelableProvider {
  export type State = LabelableProviderState
  export type Props = LabelableProviderProps
}
