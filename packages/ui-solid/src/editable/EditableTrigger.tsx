import { useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { editablePrimitive } from '@hamur/ui-dom/editable'
import type { PartProps } from '../internals/Element'
import { detachedInstance, instanceContext, usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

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

export interface EditableTriggerProps
  extends
    PartProps<EditableTriggerState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

const RootContext = instanceContext(editablePrimitive)

/**
 * EditTrigger (rendered while not editing), SubmitTrigger and CancelTrigger (rendered while
 * editing): a button named by `labels` and the Field label ("Edit Display name"). Outside a
 * Root it renders on an instance of its own: disabled, named by the author alone, and it warns.
 */
export function EditableTrigger(
  slot: 'editTrigger' | 'submitTrigger' | 'cancelTrigger',
  props: EditableTriggerProps,
): JSX.Element {
  let instance = useContext(RootContext)
  if (!instance) {
    instance = detachedInstance(editablePrimitive)
    instance.update({ outside: true } as never)
  }
  return usePart(instance, slot, props as UsePartProps, 'button')
}
