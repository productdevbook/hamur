import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { clipboardPrimitive } from '@hamur/ui-dom/clipboard'
import type { PartProps } from '../internals/Element'
import { useRootInstance } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { clipboardParts } from './ClipboardRoot'
import type { ClipboardRootState } from './ClipboardRoot'

export { getNodesText } from '../internals/triggerText'

/**
 * A button that copies the value. Its name stays the same in every status: its text, or "Copy"
 * when it has none, followed by the Label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardTrigger(props: ClipboardTriggerProps): JSX.Element {
  const instance = useRootInstance(clipboardPrimitive, 'Clipboard')
  return createComponent(
    clipboardParts.Trigger,
    withChildrenText(props, instance, 'trigger') as never,
  )
}

export interface ClipboardTriggerState extends ClipboardRootState {}

export interface ClipboardTriggerProps
  extends
    PartProps<ClipboardTriggerState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'id' | 'aria-label' | 'aria-labelledby'
    > {
  id?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the button stays focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ClipboardTrigger {
  export type State = ClipboardTriggerState
  export type Props = ClipboardTriggerProps
}
