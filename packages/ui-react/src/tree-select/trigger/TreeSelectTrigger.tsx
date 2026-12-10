'use client'
import * as React from 'react'
import { getTreeSelectTriggerAttrs, treeSelectTriggerView } from '@hamur/ui-dom/tree-select'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { PopoverTrigger } from '../../popover/trigger/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../../popover/trigger/PopoverTrigger'
import { memo, useSelect } from '../../internals/primitive'
import { treeSelectApi, useTreeSelectInstance } from '../root/TreeSelectRoot'

const refOf = memo(
  (instance: object) => (element: HTMLElement | null) =>
    treeSelectApi(instance as never).setTrigger(element),
)

/**
 * A button that opens the popup and shows the value. It is a `combobox` whose popup is a `tree`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectTrigger = React.forwardRef(function TreeSelectTrigger(
  componentProps: TreeSelectTrigger.Props,
  forwardedRef: React.ForwardedRef<HTMLElement>,
) {
  const instance = useTreeSelectInstance()
  useSelect(instance, treeSelectTriggerView)
  const { disabled: disabledProp, ...elementProps } = componentProps
  const ref = useMergedRefs(forwardedRef, refOf(instance))
  const { disabled, ...attrs } = getTreeSelectTriggerAttrs(instance, { disabled: disabledProp })

  return (
    <PopoverTrigger
      {...(attrs as any)}
      onKeyDown={(event: React.KeyboardEvent) =>
        treeSelectApi(instance).triggerKeyDown(event.nativeEvent, disabledProp)
      }
      {...(elementProps as any)}
      disabled={disabled as boolean}
      ref={ref}
    />
  )
})

export interface TreeSelectTriggerState extends PopoverTriggerState {}

export interface TreeSelectTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace TreeSelectTrigger {
  export type State = TreeSelectTriggerState
  export type Props = TreeSelectTriggerProps
}
