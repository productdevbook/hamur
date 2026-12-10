'use client'
import * as React from 'react'
import { getTreeSelectPopupAttrs } from '@hamur/ui-dom/tree-select'
import { PopoverPopup } from '../../popover/popup/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../../popover/popup/PopoverPopup'
import { treeSelectApi, useTreeSelectInstance } from '../root/TreeSelectRoot'

/**
 * The container of the tree and the optional Input. Focus moves to the Input, else to the
 * selected item, when it opens, and returns to the trigger when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectPopup = React.forwardRef(function TreeSelectPopup(
  componentProps: TreeSelectPopup.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const instance = useTreeSelectInstance()
  const { initialFocus, onKeyDown, ...elementProps } = componentProps
  const attrs = getTreeSelectPopupAttrs(instance, { initialFocus })

  return (
    <PopoverPopup
      {...elementProps}
      initialFocus={attrs.initialFocus as PopoverPopupProps['initialFocus']}
      onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event as any)
        treeSelectApi(instance).popupKeyDown(event.nativeEvent)
      }}
      ref={forwardedRef}
    />
  )
})

export interface TreeSelectPopupState extends PopoverPopupState {}

export interface TreeSelectPopupProps extends PopoverPopupProps {}

export namespace TreeSelectPopup {
  export type State = TreeSelectPopupState
  export type Props = TreeSelectPopupProps
}
