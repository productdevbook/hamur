import { createMemo, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { colorSwatchPickerPrimitive } from '@hamur/ui-dom/color-swatch-picker'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'

/**
 * A preset color: a radio named by the color's description (or its `aria-label`), checked when
 * its color equals the value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Color Swatch Picker](https://base-ui.com/react/components/color-swatch-picker)
 */
export function ColorSwatchPickerItem(props: ColorSwatchPickerItemProps): JSX.Element {
  const instance = useRootInstance(colorSwatchPickerPrimitive, 'ColorSwatchPicker')
  const tag = createMemo(() => (props.nativeButton ? 'button' : 'span'))
  return createMemo(() => {
    const element = tag()
    return untrack(() => usePart(instance, 'item', props as never, element))
  }) as unknown as JSX.Element
}

export interface ColorSwatchPickerItemState {
  /**
   * Whether the item's color is the value.
   */
  checked: boolean
  /**
   * Whether the item or the swatch picker is disabled.
   */
  disabled: boolean
}

export interface ColorSwatchPickerItemProps
  extends
    PartProps<ColorSwatchPickerItemState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The item's color, any CSS color string.
   */
  value: string
  /**
   * Whether the item cannot be checked. Arrow keys skip it.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace ColorSwatchPickerItem {
  export type State = ColorSwatchPickerItemState
  export type Props = ColorSwatchPickerItemProps
}
