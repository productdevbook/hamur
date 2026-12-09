import { createComponent, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { colorPickerWheelPrimitive } from '@hamur/ui-dom/color-picker'
import type { PartProps } from '../internals/Element'
import { invoke, usePart } from '../internals/primitive'
import { ScopeInput, rangeInputs, useScopeInstance } from './context'

/**
 * The thumb of the wheel, placed on the ring at the hue's angle. It holds the visually hidden
 * range input that takes focus and the keys.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerWheelThumb(props: ColorPickerWheelThumbProps): JSX.Element {
  const instance = useScopeInstance(colorPickerWheelPrimitive, 'ColorPickerWheel', 'WheelThumb')
  const inputs = rangeInputs(instance)
  const content = (state: unknown) =>
    untrack(() => {
      const children = props.children
      return [
        typeof children === 'function' && children.length
          ? (children as (state: unknown) => JSX.Element)(state)
          : children,
        createComponent(ScopeInput, { instance, slot: 'input', ref: inputs.ref('input') }),
      ]
    })
  return usePart(
    instance,
    'thumb',
    merge(omit(props, 'children'), {
      children: content,
      onChange(event: Event) {
        invoke((props as Record<string, unknown>).onChange, event)
        inputs.putBack(event)
      },
    }) as never,
    'div',
  )
}

export interface ColorPickerWheelThumbState {
  /**
   * Whether a pointer drags on the wheel.
   */
  dragging: boolean
  /**
   * Whether the thumb's input has focus.
   */
  focused: boolean
}

export interface ColorPickerWheelThumbProps
  extends
    PartProps<ColorPickerWheelThumbState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ColorPickerWheelThumb {
  export type State = ColorPickerWheelThumbState
  export type Props = ColorPickerWheelThumbProps
}
