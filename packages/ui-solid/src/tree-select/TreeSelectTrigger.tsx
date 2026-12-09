import { createMemo, merge, omit, untrack } from 'solid-js'
import { getTreeSelectTriggerAttrs, treeSelectTriggerView } from '@hamur/ui-dom/tree-select'
import { follow } from '../internals/picker'
import { invoke, useSelect } from '../internals/primitive'
import { PopoverTrigger } from '../popover/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../popover/PopoverTrigger'
import { treeSelectApi, useTreeSelectInstance } from './context'

/**
 * A button that opens the popup and shows the value. It is a `combobox` whose popup is a `tree`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectTrigger(props: TreeSelectTriggerProps) {
  const instance = useTreeSelectInstance()
  const view = useSelect(instance, treeSelectTriggerView)
  const attrs = createMemo(() => {
    view()
    return getTreeSelectTriggerAttrs(instance, { disabled: props.disabled })
  })
  const part = merge(follow(attrs), omit(props, 'onKeyDown'), {
    get disabled() {
      return attrs().disabled
    },
    get ref() {
      return [
        (element: HTMLElement | null) => treeSelectApi(instance).setTrigger(element),
        props.ref,
      ]
    },
    onKeyDown(event: KeyboardEvent) {
      invoke(
        untrack(() => props.onKeyDown),
        event,
      )
      treeSelectApi(instance).triggerKeyDown(
        event,
        untrack(() => props.disabled),
      )
    },
  }) as PopoverTriggerProps
  return <PopoverTrigger {...part} />
}

export interface TreeSelectTriggerState extends PopoverTriggerState {}

export interface TreeSelectTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace TreeSelectTrigger {
  export type State = TreeSelectTriggerState
  export type Props = TreeSelectTriggerProps
}
