import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getClipboardInputValue } from '@hamur/ui-core/clipboard'
import { clipboardPrimitive } from '@hamur/ui-dom/clipboard'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { ClipboardRootState } from './ClipboardRoot'

/**
 * Shows the value as text; its children replace it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardValue(props: ClipboardValueProps): JSX.Element {
  const instance = useRootInstance(clipboardPrimitive, 'Clipboard')
  const text = useSelect(instance, (_, options) => getClipboardInputValue(options.value))
  const slot = merge(props, {
    get children() {
      return props.children ?? text()
    },
  })
  return usePart(instance, 'value', slot as UsePartProps, 'span')
}

export interface ClipboardValueState extends ClipboardRootState {}

export interface ClipboardValueProps
  extends
    PartProps<ClipboardValueState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ClipboardValue {
  export type State = ClipboardValueState
  export type Props = ClipboardValueProps
}
