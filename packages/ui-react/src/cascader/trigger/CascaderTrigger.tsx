'use client'
import * as React from 'react'
import { cascaderTriggerView, getCascaderTriggerAttrs } from '@hamur/ui-dom/cascader'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { PopoverTrigger } from '../../popover/trigger/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../../popover/trigger/PopoverTrigger'
import { memo, useSelect } from '../../internals/primitive'
import { cascaderApi, useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'

const refOf = memo(
  (instance: object) => (element: HTMLElement | null) =>
    cascaderApi(instance as never).setTrigger(element),
)

const CascaderTriggerPart = React.forwardRef(function CascaderTrigger(
  componentProps: CascaderTrigger.Props,
  forwardedRef: React.ForwardedRef<HTMLElement>,
) {
  const instance = useCascaderInstance()
  useSelect(instance, cascaderTriggerView)
  const { disabled: disabledProp, ...elementProps } = componentProps
  const ref = useMergedRefs(forwardedRef, refOf(instance))
  const { disabled, ...attrs } = getCascaderTriggerAttrs(instance, { disabled: disabledProp })
  const api = cascaderApi(instance)

  return (
    <PopoverTrigger
      {...(attrs as any)}
      onKeyDown={(event: React.KeyboardEvent) =>
        api.triggerKeyDown(event.nativeEvent, disabledProp)
      }
      onFocus={() => api.triggerFocus()}
      onBlur={(event: React.FocusEvent) => api.triggerBlur(event.nativeEvent)}
      {...(elementProps as any)}
      disabled={disabled as boolean}
      ref={ref}
    />
  )
})

/**
 * A button that opens the popup and shows the value. It is a `combobox` whose popup is a `tree`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderTrigger = withCascaderRoot(
  'Trigger',
  CascaderTriggerPart,
) as unknown as typeof CascaderTriggerPart

export interface CascaderTriggerState extends PopoverTriggerState {}

export interface CascaderTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace CascaderTrigger {
  export type State = CascaderTriggerState
  export type Props = CascaderTriggerProps
}
