import { createComponent, createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getCascaderPopupAttrs } from '@hamur/ui-dom/cascader'
import { invoke } from '../internals/primitive'
import { PopoverPopup } from '../popover/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../popover/PopoverPopup'
import { CascaderPopupContext, cascaderApi, useCascaderInstance } from './context'

/**
 * The container of the columns and the optional Input. Focus moves to the Input, else to the
 * highlighted item, when it opens, and returns to the trigger when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderPopup(props: CascaderPopupProps): JSX.Element {
  const instance = useCascaderInstance('Popup')
  if (!instance) return null
  const attrs = createMemo(() =>
    getCascaderPopupAttrs(instance, { initialFocus: props.initialFocus }),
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
      cascaderApi(instance).popupKeyDown(event)
    },
  }) as PopoverPopupProps
  return createComponent(CascaderPopupContext, {
    value: true,
    get children() {
      return <PopoverPopup {...part} />
    },
  })
}

export interface CascaderPopupState extends PopoverPopupState {}

export interface CascaderPopupProps extends PopoverPopupProps {}

export namespace CascaderPopup {
  export type State = CascaderPopupState
  export type Props = CascaderPopupProps
}
