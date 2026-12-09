import { createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getColorPickerLabelledBy,
  getColorPickerPopupInitialFocus,
  getColorPickerPopupLabel,
} from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { invoke, useSelect } from '../internals/primitive'
import { PopoverPopup } from '../popover/PopoverPopup'
import type { PopoverPopupProps, PopoverPopupState } from '../popover/PopoverPopup'
import { usePopoverRootContext } from '../popover/context'
import { usePickerInstance } from './context'

/**
 * The dialog that holds the editor parts, named by the Root's label. Focus moves to the Area's x
 * input when it opens, else to `ColorPicker.Input`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerPopup(props: ColorPickerPopupProps): JSX.Element {
  const instance = usePickerInstance()
  const labelledBy = useSelect(instance, getColorPickerLabelledBy as never)
  const store = usePopoverRootContext()
  const named = () => props['aria-label'] != null || props['aria-labelledby'] != null
  const name = createMemo(() => {
    labelledBy()
    return getColorPickerPopupLabel(instance)
  })
  const api = () => instance.api as unknown as ColorPickerApi
  const defaultInitialFocus = () =>
    getColorPickerPopupInitialFocus(instance, store.context.popupRef.current ?? null) ?? true

  // Focus in the popup is the picker's (the Field's focus and touch), as in the Root.
  const part = merge(
    {
      get 'aria-label'() {
        return named() || name().labelledBy ? undefined : name().label
      },
      get 'aria-labelledby'() {
        return named() ? undefined : name().labelledBy
      },
    },
    omit(props, 'initialFocus', 'onFocusIn', 'onFocusOut'),
    {
      get initialFocus() {
        return props.initialFocus === undefined ? defaultInitialFocus : props.initialFocus
      },
      onFocusIn(event: FocusEvent) {
        invoke((props as Record<string, unknown>).onFocusIn, event)
        api().focusIn()
      },
      onFocusOut(event: FocusEvent) {
        invoke((props as Record<string, unknown>).onFocusOut, event)
        api().focusOut(event.relatedTarget)
      },
    },
  ) as PopoverPopupProps

  return <PopoverPopup {...part} />
}

export interface ColorPickerPopupState extends PopoverPopupState {}

export interface ColorPickerPopupProps extends PopoverPopupProps {}

export namespace ColorPickerPopup {
  export type State = ColorPickerPopupState
  export type Props = ColorPickerPopupProps
}
