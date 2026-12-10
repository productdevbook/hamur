import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DialogHandle } from '@hamur/ui-dom/dialog'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DialogRoot'
import type { DialogTriggerState } from './context'

export interface DialogTriggerProps<Payload = unknown> extends PartProps<DialogTriggerState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  id?: string | undefined
  /** Passed to `Dialog.Root` children as `payload` when this trigger opens the dialog. */
  payload?: Payload | undefined
  /** Connects a trigger rendered outside `Dialog.Root` to the dialog of the same handle. */
  handle?: DialogHandle<Payload> | undefined
  [attribute: string]: any
}

/**
 * A button that opens the dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogTrigger<Payload = unknown>(props: DialogTriggerProps<Payload>): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}
