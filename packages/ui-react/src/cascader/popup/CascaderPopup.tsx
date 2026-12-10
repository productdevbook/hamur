'use client'
import * as React from 'react'
import { getCascaderPopupAttrs } from '@hamur/ui-dom/cascader'
import { PopoverPopup } from '../../popover/popup/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../../popover/popup/PopoverPopup'
import {
  CascaderPopupContext,
  cascaderApi,
  useCascaderInstance,
  withCascaderRoot,
} from '../root/CascaderRoot'

const CascaderPopupPart = React.forwardRef(function CascaderPopup(
  componentProps: CascaderPopup.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const instance = useCascaderInstance()
  const { initialFocus, onKeyDown, ...elementProps } = componentProps
  const attrs = getCascaderPopupAttrs(instance, { initialFocus })

  return (
    <CascaderPopupContext.Provider value>
      <PopoverPopup
        {...elementProps}
        initialFocus={attrs.initialFocus as PopoverPopupProps['initialFocus']}
        onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
          onKeyDown?.(event as any)
          cascaderApi(instance).popupKeyDown(event.nativeEvent)
        }}
        ref={forwardedRef}
      />
    </CascaderPopupContext.Provider>
  )
})

/**
 * The container of the columns and the optional Input. Focus moves to the Input, else to the
 * highlighted item, when it opens, and returns to the trigger when it closes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderPopup = withCascaderRoot(
  'Popup',
  CascaderPopupPart,
) as unknown as typeof CascaderPopupPart

export interface CascaderPopupState extends PopoverPopupState {}

export interface CascaderPopupProps extends PopoverPopupProps {}

export namespace CascaderPopup {
  export type State = CascaderPopupState
  export type Props = CascaderPopupProps
}
