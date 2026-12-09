'use client'
import * as React from 'react'
import type { SchedulerEvent, SchedulerHandleState, SchedulerSegment } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useSchedulerInstance } from '../root/SchedulerRoot'

/** The MoveHandle and the ResizeHandles (rows 30 to 39): the handle's id names it with its event. */
export function useSchedulerHandle(
  slot: 'moveHandle' | 'resizeHandle',
  part: string,
  componentProps: SchedulerHandleProps,
) {
  const instance = useSchedulerInstance(part)
  const id = useBaseUiId(componentProps.id)
  const partKey = React.useId()
  return usePart(instance, slot, { ...componentProps, id, partKey }, 'button')
}

export interface SchedulerHandleProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SchedulerHandleState> {
  /**
   * The event whose handle this is.
   */
  event: SchedulerEvent
  /**
   * The segment of the event drawn by the Event this handle follows.
   */
  segment?: SchedulerSegment | undefined
}
