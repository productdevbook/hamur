import { createComponent, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getImageCompareRootValue,
  imageComparePrimitive,
  imageCompareTags,
} from '@hamur/ui-dom/image-compare'
import type {
  ImageCompareApi,
  ImageCompareOptions,
  ImageCompareView,
} from '@hamur/ui-dom/image-compare'
import type { PartProps } from '../internals/Element'
import { invoke, usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import type { ImageCompareRootState } from './context'

type Bag = Record<string, any>

// What the input takes; the handle's own element must not show them.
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

// An uncontrolled comparison's `value` reaches the part as the input's default value, which a range input does not show.
const renderInput = (props: Bag) => (
  <input
    {...merge(omit(props, 'prop:defaultValue'), {
      get value() {
        return props['prop:defaultValue'] ?? props.value
      },
    })}
  />
)

function ImageCompareHandleInput(props: UsePartProps & { instance: any }) {
  return usePart(
    props.instance,
    'input',
    omit(props, 'instance') as UsePartProps,
    imageCompareTags.input,
  )
}

/**
 * The grip at the position. It holds the visually hidden `<input type="range">` that takes
 * focus and the keys.
 * Renders a `<div>` element and a nested `<input type="range">`.
 */
export function ImageCompareHandle(props: ImageCompareHandleProps): JSX.Element {
  const instance = useRootInstance(imageComparePrimitive, 'ImageCompare')
  const api = instance.api as unknown as ImageCompareApi
  // The blur and focus that restore `:focus-visible` are internal and skip the user's handlers.
  const unlessRestoring = (name: 'onBlur' | 'onFocus') => (event: Event) => {
    if (!api.isRestoringFocus()) invoke(props[name], event)
  }
  // The input shows the comparison's value, as a controlled input does: a change the parent did not
  // accept is put back. The handle hears the `change` after the input's own listener ran.
  const putBack = (event: Event) => {
    const input = event.target as HTMLInputElement
    if (input.type !== 'range') return
    const expected = getImageCompareRootValue(
      instance.state as ImageCompareView,
      instance.options as ImageCompareOptions,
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
        createComponent(ImageCompareHandleInput, merge(input, { instance }) as never),
      ]
    })
  return usePart(
    instance,
    'handle',
    merge(omit(props as Bag, ...INPUT_ONLY, ...FOR_INPUT), {
      children: content,
      onChange(event: Event) {
        invoke(props.onChange, event)
        putBack(event)
      },
    }) as never,
    imageCompareTags.handle,
  )
}

export type ImageCompareHandleState = ImageCompareRootState

export interface ImageCompareHandleProps
  extends
    PartProps<ImageCompareHandleState>,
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
   * Receives the formatted value ("50%") and the value. By default the value is spelled with the long unit ("50 percent").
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

export namespace ImageCompareHandle {
  export type State = ImageCompareHandleState
  export type Props = ImageCompareHandleProps
}
