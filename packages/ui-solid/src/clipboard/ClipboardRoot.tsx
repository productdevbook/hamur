import { createComponent, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ClipboardLabels,
  ClipboardStatus,
  ClipboardStatusChangeEventDetails,
  ClipboardStatusChangeReason,
  ClipboardValue,
} from '@hamur/ui-core'
import { clipboardPrimitive, clipboardTags } from '@hamur/ui-dom/clipboard'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'
import { usePartState } from '../internals/triggerText'

export const clipboardParts = createParts(clipboardPrimitive, clipboardTags)

/**
 * Groups all parts of the clipboard: a button that copies a text, with an optional label, field
 * and display of the text. Renders a `<div>` element, with the status region as its last child.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardRoot(props: ClipboardRootProps): JSX.Element {
  return createComponent(
    clipboardParts.Root,
    merge(props, {
      // The status region is made once, whatever a function child reads.
      get children() {
        const content = props.children
        return untrack(() => [
          typeof content === 'function'
            ? content(
                usePartState(useRootInstance(clipboardPrimitive, 'Clipboard'), 'root') as never,
              )
            : content,
          createComponent(clipboardParts.Status, {}),
        ])
      },
    }) as never,
  )
}

export interface ClipboardRootState {
  /**
   * Where the copy is: `idle`, `copying` while the value is written, `copied` or `failed` until
   * the timeout.
   */
  status: ClipboardStatus
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export type ClipboardRootStatusChangeEventReason = ClipboardStatusChangeReason
export type ClipboardRootStatusChangeEventDetails = ClipboardStatusChangeEventDetails

export interface ClipboardRootProps
  extends
    PartProps<ClipboardRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The text written on a press, or a function called once per press that returns it or a
   * promise of it.
   */
  value: ClipboardValue
  /**
   * The milliseconds `copied` and `failed` last before the status returns to `idle`;
   * `Infinity` keeps the result until the next press.
   * @default 2000
   */
  timeout?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Event handler called on every status change, `copying` and `idle` included.
   */
  onStatusChange?:
    | ((status: ClipboardStatus, eventDetails: ClipboardRootStatusChangeEventDetails) => void)
    | undefined
  /**
   * The texts, in English by default: the Trigger's name and the announcements.
   */
  labels?: Partial<ClipboardLabels> | undefined
}

export namespace ClipboardRoot {
  export type State = ClipboardRootState
  export type Props = ClipboardRootProps
  export type StatusChangeEventReason = ClipboardRootStatusChangeEventReason
  export type StatusChangeEventDetails = ClipboardRootStatusChangeEventDetails
  export type Labels = ClipboardLabels
}
