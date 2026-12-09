'use client'
import { clipboardPrimitive } from '@hamur/ui-dom/clipboard'
import { getClipboardInputValue } from '@hamur/ui-core/clipboard'
import type { ClipboardValue as Value } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { ClipboardRootState } from '../root/ClipboardRoot'

/**
 * Shows the value as text; its children replace it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardValue(componentProps: ClipboardValue.Props) {
  const instance = useRootInstance(instanceContext(clipboardPrimitive), 'Clipboard')
  const text = getClipboardInputValue(instance.options.value as Value)
  const children = componentProps.children ?? text
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export interface ClipboardValueState extends ClipboardRootState {}

export interface ClipboardValueProps extends BaseUIComponentProps<'span', ClipboardValueState> {}

export namespace ClipboardValue {
  export type State = ClipboardValueState
  export type Props = ClipboardValueProps
}
