'use client'
import * as React from 'react'
import { getColorPickerLabelledBy, getColorPickerTriggerProps } from '@hamur/ui-dom/color-picker'
import type { ColorPickerApi } from '@hamur/ui-dom/color-picker'
import { isColorPickerPartNamed } from '@hamur/ui-dom'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { PopoverTrigger } from '../../popover/trigger/PopoverTrigger'
import type { PopoverTriggerProps, PopoverTriggerState } from '../../popover/trigger/PopoverTrigger'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useSelect } from '../../internals/primitive'
import { getChildrenText } from '../utils/getChildrenText'
import { usePickerInstance, usePickerModel } from '../utils/colorPickerParts'

/**
 * A button that opens the popup. It is named "Choose color" with the color's name ("Choose color,
 * dark blue") unless it has text or `aria-label`; a `ColorPicker.Swatch` inside shows the color.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerTrigger = React.forwardRef(function ColorPickerTrigger(
  componentProps: ColorPickerTrigger.Props,
  forwardedRef: React.ForwardedRef<HTMLElement>,
) {
  const instance = usePickerInstance()
  usePickerModel(instance)
  useSelect(instance, getColorPickerLabelledBy as never)
  const { disabled: disabledProp, id: idProp, ...elementProps } = componentProps
  const id = useBaseUiId(idProp)
  const elementRef = React.useRef<HTMLElement | null>(null)
  const register = React.useCallback(
    (element: HTMLElement | null) =>
      (instance.api as unknown as ColorPickerApi).setElement('trigger', element),
    [instance],
  )
  const ref = useMergedRefs(forwardedRef, register, elementRef)

  // The server render reads the text the children carry; once mounted, the rendered text counts.
  const [renderedText, setRenderedText] = React.useState<string | null>(null)
  useIsoLayoutEffect(() => {
    setRenderedText(elementRef.current?.textContent ?? '')
  })
  const named = isColorPickerPartNamed({
    label: elementProps['aria-label'],
    labelledBy: elementProps['aria-labelledby'],
    text: renderedText ?? getChildrenText(elementProps.children),
  })
  const picker = getColorPickerTriggerProps(instance, { named, id, disabled: disabledProp })

  return (
    <PopoverTrigger
      aria-label={picker['aria-label']}
      aria-labelledby={picker['aria-labelledby']}
      data-empty={picker['data-empty']}
      {...(elementProps as object)}
      id={id}
      disabled={picker.disabled}
      ref={ref}
    />
  )
})

export interface ColorPickerTriggerState extends PopoverTriggerState {}

export interface ColorPickerTriggerProps extends Omit<
  PopoverTriggerProps,
  'handle' | 'payload' | 'openOnHover' | 'delay' | 'closeDelay'
> {}

export namespace ColorPickerTrigger {
  export type State = ColorPickerTriggerState
  export type Props = ColorPickerTriggerProps
}
