import { createComponent, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getSliderThumbIndex,
  getSliderViewValues,
  sliderPrimitive,
  sliderTags,
} from '@hamur/ui-dom/slider'
import type { SliderApi } from '@hamur/ui-dom/slider'
import { sliderThumbPrehydrationScript } from '@hamur/ui-dom'
import type { PartProps } from '../internals/Element'
import { invoke, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useIsHydrating } from '../internals/hydration'
import type { RefInput } from '../internals/refs'
import { useCSPContext } from '../csp-provider'
import type { SliderRootState } from './context'

type Bag = Record<string, any>

// What both the thumb and its input take.
const SHARED = [
  'aria-describedby',
  'aria-label',
  'aria-labelledby',
  'aria-valuetext',
  'getAriaLabel',
  'getAriaValueText',
  'disabled',
  'index',
]
// What only the input takes.
const INPUT_ONLY = [
  'inputRef',
  'onBlur',
  'onFocus',
  'onKeyDown',
  'tabIndex',
  'tabindex',
  'children',
]

// Only the input carries these; the thumb's own element must not show them.
const THUMB_OMIT = ['aria-describedby', 'aria-label', 'aria-labelledby', 'aria-valuetext']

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

function SliderThumbInput(props: UsePartProps & { instance: any }) {
  return usePart(props.instance, 'input', omit(props, 'instance') as UsePartProps, sliderTags.input)
}

/**
 * The draggable part of the slider at the tip of the indicator.
 * Renders a `<div>` element and a nested `<input type="range">`.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderThumb(props: SliderThumbProps): JSX.Element {
  const instance = useRootInstance(sliderPrimitive, 'Slider')
  const api = instance.api as unknown as SliderApi
  const hydrating = useIsHydrating()
  const csp = useCSPContext()
  const index = untrack(() => props.index)
  const key = index ?? createUniqueId()
  const edge = useSelect(instance, (_, options) => options.thumbAlignment === 'edge')
  const last = useSelect(
    instance,
    (state, options) =>
      getSliderThumbIndex(state, options, { key, index }) ===
      getSliderViewValues(state, options).values.length - 1,
  )
  // The blur and focus that restore `:focus-visible` are internal and skip the user's handlers.
  const unlessRestoring = (name: 'onBlur' | 'onFocus') => (event: Event) => {
    if (!api.isRestoringFocus(key)) invoke(props[name], event)
  }
  const input = merge(forward(props, SHARED), {
    key,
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
  // The server renders the script with the last thumb, so all preceding thumbs are in the DOM. It
  // stays through the hydration and is removed once the thumb has mounted.
  const content = (state: unknown) =>
    untrack(() => {
      const children = props.children
      return [
        typeof children === 'function'
          ? (children as (state: unknown) => JSX.Element)(state)
          : children,
        createComponent(SliderThumbInput, merge(input, { instance }) as never),
        <>
          {hydrating() && edge() && last() && (
            <script nonce={csp().nonce} innerHTML={sliderThumbPrehydrationScript} />
          )}
        </>,
      ]
    })
  return usePart(
    instance,
    'thumb',
    merge(omit(props as Bag, ...INPUT_ONLY, ...THUMB_OMIT), { key, children: content }) as never,
    sliderTags.thumb,
  )
}

export interface SliderThumbState extends SliderRootState {}

export interface SliderThumbProps
  extends
    PartProps<SliderThumbState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      | 'class'
      | 'style'
      | 'ref'
      | 'children'
      | 'id'
      | 'onBlur'
      | 'onFocus'
      | 'onKeyDown'
      | 'tabIndex'
      | 'aria-describedby'
      | 'aria-label'
      | 'aria-labelledby'
      | 'aria-valuetext'
    > {
  /**
   * The id of the thumb element.
   */
  id?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the thumb should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A string value that provides a user-friendly name for the `aria-valuenow` attribute.
   */
  'aria-valuetext'?: string | undefined
  /**
   * A function which returns a string value that provides a user-friendly name for the input
   * associated with the thumb.
   */
  getAriaLabel?: ((index: number) => string) | null | undefined
  /**
   * A function which returns a string value that provides a user-friendly name for the
   * `aria-valuenow` attribute.
   */
  getAriaValueText?:
    | ((formattedValue: string, value: number, index: number) => string)
    | null
    | undefined
  /**
   * The index of the thumb which corresponds to the index of its value in the `value` or
   * `defaultValue` array. This prop is required to support server-side rendering for range
   * sliders with multiple thumbs.
   */
  index?: number | undefined
  /**
   * A ref to access the nested input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  /**
   * A blur handler of the nested input element.
   */
  onBlur?: ((event: FocusEvent) => void) | undefined
  /**
   * A focus handler of the nested input element.
   */
  onFocus?: ((event: FocusEvent) => void) | undefined
  /**
   * A key down handler of the nested input element.
   */
  onKeyDown?: ((event: KeyboardEvent) => void) | undefined
  /**
   * Optional tab index attribute forwarded to the thumb input. If not provided, the thumb input
   * uses the default `tabIndex`.
   */
  tabIndex?: number | undefined
  tabindex?: number | undefined
}

export namespace SliderThumb {
  export type State = SliderThumbState
  export type Props = SliderThumbProps
}
