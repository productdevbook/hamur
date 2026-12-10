import { createMemo, merge, omit, untrack } from 'solid-js'
import { getTreeSelectPopupAttrs } from '@hamur/ui-dom/tree-select'
import { invoke } from '../internals/primitive'
import { PopoverPopup } from '../popover/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../popover/PopoverPopup'
import { treeSelectApi, useTreeSelectInstance } from './context'

/**
 * The container of the tree and the optional Input. Focus moves to the Input, else to the
 * selected item, when it opens, and returns to the trigger when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectPopup(props: TreeSelectPopupProps) {
  const instance = useTreeSelectInstance()
  const attrs = createMemo(() =>
    getTreeSelectPopupAttrs(instance, { initialFocus: props.initialFocus }),
  )
  const part = merge(omit(props, 'onKeyDown', 'initialFocus'), {
    get initialFocus() {
      return attrs().initialFocus
    },
    onKeyDown(event: KeyboardEvent) {
      invoke(
        untrack(() => props.onKeyDown),
        event,
      )
      treeSelectApi(instance).popupKeyDown(event)
    },
  }) as PopoverPopupProps
  return <PopoverPopup {...part} />
}

export interface TreeSelectPopupState extends PopoverPopupState {}

export interface TreeSelectPopupProps extends PopoverPopupProps {}

export namespace TreeSelectPopup {
  export type State = TreeSelectPopupState
  export type Props = TreeSelectPopupProps
}
