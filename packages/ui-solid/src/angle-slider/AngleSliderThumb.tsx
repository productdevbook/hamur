import { createComponent, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  angleSliderPrimitive,
  angleSliderTags,
  getAngleSliderValue,
} from '@hamur/ui-dom/angle-slider'
import type {
  AngleSliderApi,
  AngleSliderOptions,
  AngleSliderView,
} from '@hamur/ui-dom/angle-slider'
import type { PartProps } from '../internals/Element'
import { invoke, usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import type { AngleSliderRootState } from './context'

type Bag = Record<string, any>

// What the input takes; the thumb's own element must not show them.
const FOR_INPUT = [
  'aria-describedby',
  'aria-label',
  'aria-labelledby',
  'aria-valuetext',
  'getAriaValueText',
]
const INPUT_ONLY = [
  'inputRef',
  'onBlur',
  'onFocus',
  'onKeyDown',
  'tabIndex',
  'tabindex',
  'children',
]

function forward(props: Bag, names: readonly string[]) {
  const out: Bag = {}
  for (const name of names) {
    Object.defineProperty(out, name, { enumerable: true, get: () => props[name] })
  }
  return out
}

// An uncontrolled slider's `value` reaches the part as the input's default value, which a range input does not show.
const renderInput = (props: Bag) => (
  <input
    {...merge(omit(props, 'prop:defaultValue'), {
      get value() {
        return props['prop:defaultValue'] ?? props.value
      },
    })}
  />
)

function AngleSliderThumbInput(props: UsePartProps & { instance: any }) {
  return usePart(
    props.instance,
    'input',
    omit(props, 'instance') as UsePartProps,
    angleSliderTags.input,
  )
}

/**
 * The thumb on the circle at the value. It holds the visually hidden `<input type="range">` that
 * takes focus and the keys.
 * Renders a `<div>` element and a nested `<input type="range">`.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export function AngleSliderThumb(props: AngleSliderThumbProps): JSX.Element {
  const instance = useRootInstance(angleSliderPrimitive, 'AngleSlider')
  const api = instance.api as unknown as AngleSliderApi
  // The blur and focus that restore `:focus-visible` are internal and skip the user's handlers.
  const unlessRestoring = (name: 'onBlur' | 'onFocus') => (event: Event) => {
    if (!api.isRestoringFocus()) invoke(props[name], event)
  }
  // The input shows the slider's value, as a controlled input does: a change the parent did not
  // accept is put back. The thumb hears the `change` after the input's own listener ran.
  const putBack = (event: Event) => {
    const input = event.target as HTMLInputElement
    if (input.type !== 'range') return
    const expected = getAngleSliderValue(
      instance.state as AngleSliderView,
      instance.options as AngleSliderOptions,
    )
    if (input.valueAsNumber !== expected) input.value = String(expected)
  }
  const input = merge(forward(props, FOR_INPUT), {
    render: renderInput,
    get ref() {
      return props.inputRef
    },
    get tabindex() {
      return props.tabIndex ?? props.tabindex
    },
    get onKeyDown() {
      return props.onKeyDown
    },
    onBlur: unlessRestoring('onBlur'),
    onFocus: unlessRestoring('onFocus'),
  })
  const content = (state: unknown) =>
    untrack(() => {
      const children = props.children
      return [
        typeof children === 'function'
          ? (children as (state: unknown) => JSX.Element)(state)
          : children,
        createComponent(AngleSliderThumbInput, merge(input, { instance }) as never),
      ]
    })
  return usePart(
    instance,
    'thumb',
    merge(omit(props as Bag, ...INPUT_ONLY, ...FOR_INPUT), {
      children: content,
      onChange(event: Event) {
        invoke(props.onChange, event)
        putBack(event)
      },
    }) as never,
    angleSliderTags.thumb,
  )
}

export type AngleSliderThumbState = AngleSliderRootState

export interface AngleSliderThumbProps
  extends
    PartProps<AngleSliderThumbState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      | 'class'
      | 'style'
      | 'ref'
      | 'children'
      | 'onBlur'
      | 'onFocus'
      | 'onKeyDown'
      | 'tabIndex'
      | 'aria-describedby'
      | 'aria-label'
      | 'aria-labelledby'
      | 'aria-valuetext'
    > {
  'aria-describedby'?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * A string value forwarded to the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * Ignored when `getAriaValueText` is provided.
   */
  'aria-valuetext'?: string | undefined
  /**
   * A function which returns a string value for the [`aria-valuetext`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) attribute of the `input`.
   * Receives the visible text ("90°") and the value. By default the value is spelled with the long unit ("90 degrees").
   */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
  /**
   * A ref to access the nested input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  /**
   * A blur handler forwarded to the `input`.
   */
  onBlur?: ((event: FocusEvent) => void) | undefined
  /**
   * A focus handler forwarded to the `input`.
   */
  onFocus?: ((event: FocusEvent) => void) | undefined
  /**
   * A keydown handler forwarded to the `input`.
   */
  onKeyDown?: ((event: KeyboardEvent) => void) | undefined
  /**
   * Optional tab index attribute forwarded to the `input`.
   */
  tabIndex?: number | undefined
  tabindex?: number | undefined
}

export namespace AngleSliderThumb {
  export type State = AngleSliderThumbState
  export type Props = AngleSliderThumbProps
}
