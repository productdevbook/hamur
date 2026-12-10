import { createEffect, createMemo, createSignal, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { usePickerInstance } from './context'

/**
 * A button that picks a color from the screen with the browser's EyeDropper API, keeping the
 * current alpha. Where the browser lacks the API it stays focusable with `aria-disabled`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export function ColorPickerEyeDropper(props: ColorPickerEyeDropperProps): JSX.Element {
  const instance = usePickerInstance()
  let element: HTMLElement | null = null
  const children = createMemo(() => props.children)
  // Other children than text are read from the DOM: text names the button, an icon keeps the label.
  const [hasText, setHasText] = createSignal(false)
  createEffect(children, () => {
    setHasText((element?.textContent ?? '').trim() !== '')
  })
  const named = () => {
    const child = children()
    return (
      props['aria-label'] != null ||
      props['aria-labelledby'] != null ||
      (typeof child === 'string' && child.trim() !== '') ||
      typeof child === 'number' ||
      hasText()
    )
  }
  const part = merge(props, {
    get children() {
      return children()
    },
    get named() {
      return named()
    },
    get ref() {
      return [
        (target: HTMLElement) => {
          element = target
        },
        props.ref,
      ]
    },
  })
  return usePart(instance, 'eyeDropper', part as UsePartProps, 'button')
}

export interface ColorPickerEyeDropperState {
  /**
   * Whether the browser lacks the EyeDropper API (also before hydration).
   */
  unsupported: boolean
  /**
   * Whether the eyedropper is open.
   */
  active: boolean
  /**
   * Whether the color picker is disabled.
   */
  disabled: boolean
}

export interface ColorPickerEyeDropperProps
  extends
    PartProps<ColorPickerEyeDropperState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the button stays focusable when disabled or unsupported.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ColorPickerEyeDropper {
  export type State = ColorPickerEyeDropperState
  export type Props = ColorPickerEyeDropperProps
}
