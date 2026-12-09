import { createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getColorPickerValueText } from '@hamur/ui-dom/color-picker'
import type { ColorFormat, WorkingColor } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { usePickerInstance, usePickerModel } from './context'

/**
 * The color as text, in the Root's format or its own. It is plain text, not a live region.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerValue(props: ColorPickerValueProps): JSX.Element {
  const instance = usePickerInstance()
  const model = usePickerModel(instance)
  const text = createMemo(() => {
    model()
    return getColorPickerValueText(instance, props.format)
  })
  // A function child takes the value and the color, not the state.
  const part = merge(props, {
    get children() {
      const child = props.children
      return typeof child === 'function'
        ? child(text().value, text().color)
        : (child ?? text().text)
    },
  })
  return usePart(instance, 'value', part as UsePartProps, 'span')
}

export interface ColorPickerValueState {
  /**
   * Whether there is no color.
   */
  empty: boolean
}

export interface ColorPickerValueProps
  extends
    Omit<PartProps<ColorPickerValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The format of the text. The Root's by default.
   */
  format?: ColorFormat | undefined
  /**
   * The content, or a function of the value in the format (`null` for no color) and the working
   * color.
   */
  children?: JSX.Element | ((value: string | null, color: WorkingColor) => JSX.Element)
}

export namespace ColorPickerValue {
  export type State = ColorPickerValueState
  export type Props = ColorPickerValueProps
}
