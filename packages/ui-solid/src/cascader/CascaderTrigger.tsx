import { createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { cascaderTriggerView, getCascaderTriggerAttrs } from '@hamur/ui-dom/cascader'
import { follow } from '../internals/picker'
import { invoke, useSelect } from '../internals/primitive'
import { PopoverTrigger } from '../popover/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../popover/PopoverTrigger'
import { cascaderApi, useCascaderInstance } from './context'

/**
 * A button that opens the popup and shows the value. It is a `combobox` whose popup is a `tree`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderTrigger(props: CascaderTriggerProps): JSX.Element {
  const instance = useCascaderInstance('Trigger')
  if (!instance) return null
  const view = useSelect(instance, cascaderTriggerView)
  const attrs = createMemo(() => {
    view()
    return getCascaderTriggerAttrs(instance, { disabled: props.disabled })
  })
  const api = cascaderApi(instance)
  const part = merge(follow(attrs), omit(props, 'onKeyDown', 'onFocus', 'onBlur'), {
    get disabled() {
      return attrs().disabled
    },
    get ref() {
      return [(element: HTMLElement | null) => api.setTrigger(element), props.ref]
    },
    onKeyDown(event: KeyboardEvent) {
      invoke(
        untrack(() => props.onKeyDown),
        event,
      )
      api.triggerKeyDown(
        event,
        untrack(() => props.disabled),
      )
    },
    onFocus(event: FocusEvent) {
      invoke(
        untrack(() => props.onFocus),
        event,
      )
      api.triggerFocus()
    },
    onBlur(event: FocusEvent) {
      invoke(
        untrack(() => props.onBlur),
        event,
      )
      api.triggerBlur(event)
    },
  }) as PopoverTriggerProps
  return <PopoverTrigger {...part} />
}

export interface CascaderTriggerState extends PopoverTriggerState {}

export interface CascaderTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace CascaderTrigger {
  export type State = CascaderTriggerState
  export type Props = CascaderTriggerProps
}
