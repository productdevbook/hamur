import { createComponent, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ColorChannel, WorkingColor } from '@hamur/ui-core'
import { colorPickerAreaPrimitive } from '@hamur/ui-dom/color-picker'
import type { PartProps } from '../internals/Element'
import { invoke, usePart } from '../internals/primitive'
import { ScopeInput, rangeInputs, useScopeInstance } from './context'

/**
 * The thumb of the area, placed from the two channels without measuring. It holds two visually
 * hidden range inputs, one per axis, which are one Tab stop: the arrow keys move focus to the
 * input of the axis they change.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerAreaThumb(props: ColorPickerAreaThumbProps): JSX.Element {
  const instance = useScopeInstance(colorPickerAreaPrimitive, 'ColorPickerArea', 'AreaThumb')
  const inputs = rangeInputs(instance)
  const content = (state: unknown) =>
    untrack(() => {
      const children = props.children
      return [
        typeof children === 'function' && children.length
          ? (children as (state: unknown) => JSX.Element)(state)
          : children,
        createComponent(ScopeInput, {
          instance,
          slot: 'inputX',
          ref: inputs.ref('inputX'),
          get getAriaValueText() {
            return props.getAriaValueText
          },
        }),
        createComponent(ScopeInput, {
          instance,
          slot: 'inputY',
          ref: inputs.ref('inputY'),
          get getAriaValueText() {
            return props.getAriaValueText
          },
        }),
      ]
    })
  return usePart(
    instance,
    'thumb',
    merge(omit(props, 'getAriaValueText', 'children'), {
      children: content,
      onChange(event: Event) {
        invoke((props as Record<string, unknown>).onChange, event)
        inputs.putBack(event)
      },
    }) as never,
    'div',
  )
}

export interface ColorPickerAreaThumbState {
  /**
   * Whether a pointer drags on the area.
   */
  dragging: boolean
  /**
   * Whether one of the thumb's inputs has focus.
   */
  focused: boolean
  /**
   * Whether the position lies outside the gamut.
   */
  outOfGamut: boolean
}

export interface ColorPickerAreaThumbProps
  extends
    PartProps<ColorPickerAreaThumbState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Replaces the value text of each input: `channel` is the input's channel, `color` the working
   * color.
   */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

export namespace ColorPickerAreaThumb {
  export type State = ColorPickerAreaThumbState
  export type Props = ColorPickerAreaThumbProps
}
