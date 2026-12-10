'use client'
import * as React from 'react'
import {
  getColorPickerLabelledBy,
  getColorPickerPopupInitialFocus,
  getColorPickerPopupLabel,
} from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { PopoverPopup } from '../../popover/popup/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../../popover/popup/PopoverPopup'
import { usePopoverRootContext } from '../../popover/root/PopoverRootContext'
import { useSelect } from '../../internals/primitive'
import { usePickerInstance } from '../utils/colorPickerParts'

/**
 * The dialog that holds the editor parts, named by the Root's label. Focus moves to the Area's x
 * input when it opens, else to `ColorPicker.Input`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerPopup = React.forwardRef(function ColorPickerPopup(
  componentProps: ColorPickerPopup.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const instance = usePickerInstance()
  useSelect(instance, getColorPickerLabelledBy as never)
  const store = usePopoverRootContext()
  const { initialFocus, onFocus, onBlur, ...elementProps } = componentProps
  const named = elementProps['aria-label'] != null || elementProps['aria-labelledby'] != null
  const { label, labelledBy } = getColorPickerPopupLabel(instance)
  const api = () => instance.api as unknown as ColorPickerApi

  return (
    <PopoverPopup
      aria-label={named || labelledBy ? undefined : label}
      aria-labelledby={named ? undefined : labelledBy}
      {...elementProps}
      // Focus in the popup is the picker's (the Field's focus and touch), as in the Root.
      onFocus={(event) => {
        onFocus?.(event)
        api().focusIn()
      }}
      onBlur={(event) => {
        onBlur?.(event)
        api().focusOut(event.relatedTarget)
      }}
      initialFocus={
        initialFocus === undefined
          ? () => getColorPickerPopupInitialFocus(instance, store.context.popupRef.current) ?? true
          : initialFocus
      }
      ref={forwardedRef}
    />
  )
})

export interface ColorPickerPopupState extends PopoverPopupState {}

export interface ColorPickerPopupProps extends PopoverPopupProps {}

export namespace ColorPickerPopup {
  export type State = ColorPickerPopupState
  export type Props = ColorPickerPopupProps
}
