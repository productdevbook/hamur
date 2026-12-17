'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { editablePrimitive } from '@hamur/ui-dom/editable'
import { detachedInstance, instanceContext, memo, usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

export interface EditableTriggerState {
  /**
   * Whether the trigger is disabled.
   */
  disabled: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

const RootContext = instanceContext(editablePrimitive)

// The instance of a trigger outside a Root: disabled, named by the author alone, and it warns.
const outside = memo((primitive: typeof editablePrimitive): AnyInstance => {
  const instance = detachedInstance(primitive)
  instance.update({ outside: true } as never)
  return instance as AnyInstance
})

/**
 * EditTrigger (rendered while not editing), SubmitTrigger and CancelTrigger (rendered while
 * editing): a button named by `labels` and the Field label ("Edit Display name").
 */
export function createEditableTrigger(slot: 'editTrigger' | 'submitTrigger' | 'cancelTrigger') {
  return function EditableTrigger(props: UsePartProps) {
    const instance = React.useContext(RootContext) ?? outside(editablePrimitive)
    return usePart(instance, slot, props, 'button')
  }
}
