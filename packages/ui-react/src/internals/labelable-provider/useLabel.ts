'use client'
import type * as React from 'react'
import { interactWithLabel, isLabelPress } from '@hamur/ui-dom/label'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import { useRegisteredLabelId } from '../../utils/useRegisteredLabelId'
import { useLabelableContext } from './LabelableContext'

export function useLabel(params: UseLabelParameters = {}): UseLabelReturnValue {
  const {
    id: idProp,
    fallbackControlId,
    native = false,
    setLabelId: setLabelIdProp,
    focusControl: focusControlProp,
  } = params

  const { controlId: contextControlId, setLabelId: setContextLabelId } = useLabelableContext()

  const syncLabelId = useStableCallback((nextLabelId: React.SetStateAction<string | undefined>) => {
    setContextLabelId(nextLabelId)
    setLabelIdProp?.(nextLabelId)
  })

  const id = useRegisteredLabelId(idProp, syncLabelId)

  const resolvedControlId = contextControlId ?? fallbackControlId

  function handleInteraction(event: React.MouseEvent) {
    if (native) isLabelPress(event.nativeEvent)
    else if (focusControlProp) {
      if (isLabelPress(event.nativeEvent)) focusControlProp(event, resolvedControlId)
    } else {
      interactWithLabel(event.nativeEvent, event.currentTarget, resolvedControlId)
    }
  }

  return native
    ? {
        id,
        htmlFor: resolvedControlId,
        onMouseDown: handleInteraction,
      }
    : {
        id,
        onClick: handleInteraction,
        onPointerDown(event: React.PointerEvent) {
          event.preventDefault()
        },
      }
}

export interface UseLabelParameters {
  id?: string | undefined
  /**
   * Control id used when no labelable context control id exists.
   */
  fallbackControlId?: string | undefined
  /**
   * Whether the rendered element is a native `<label>`.
   * @default false
   */
  native?: boolean | undefined
  /**
   * Additional callback to sync the current label id with local component state/store.
   */
  setLabelId?: React.Dispatch<React.SetStateAction<string | undefined>> | undefined
  /**
   * Custom focus handler for non-native labels.
   * If omitted, focus behavior targets the resolved control id.
   */
  focusControl?: ((event: React.MouseEvent, controlId: string | undefined) => void) | undefined
}

export type UseLabelReturnValue = React.HTMLAttributes<any> & React.LabelHTMLAttributes<any>

export { focusElementWithVisible, getControlById } from '@hamur/ui-dom/label'
