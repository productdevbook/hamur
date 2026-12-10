import { getContext, setContext, tick } from 'svelte'
import { getSliderThumbIndex, getSliderViewValues } from '@hamur/ui-dom/slider'
import type { SliderApi, SliderOptions, SliderView } from '@hamur/ui-dom/slider'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Handler = ((event: any) => void) | undefined

const INPUT_PROPS = [
  'aria-describedby',
  'aria-label',
  'aria-labelledby',
  'aria-valuetext',
  'getAriaLabel',
  'getAriaValueText',
  'inputRef',
  'onblur',
  'onfocus',
  'onkeydown',
  'tabIndex',
]
const contextKey = Symbol('slider-thumb-input')

/** The Label's id is derived from the root's: an `id` prop is ignored. */
export function useSliderLabel(slotProps: () => Props, restProps: () => Props) {
  return {
    slot: slotProps,
    rest: () => {
      const { id: _id, ...others } = restProps()
      return others
    },
  }
}

/**
 * A thumb is the thumb part and its input part with one key (the `index`, else the part's own
 * id); the thumb's props for the input are handed to its content through the context.
 */
export function useSliderThumb(slotProps: () => Props, restProps: () => Props, uid: string) {
  const instance = useInstance('slider')!
  const key = () => slotProps().index ?? uid
  // The blur and focus that restore `:focus-visible` are internal and skip the author's handlers.
  const guard = (handler: Handler): Handler =>
    handler &&
    ((event) => {
      if (!(instance.api as unknown as SliderApi).isRestoringFocus(key())) handler(event)
    })
  // A change the parent did not accept must not stay in the element.
  const snapBack = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement
    void tick().then(() => {
      const view = instance.view(undefined)
      const state = view.state as SliderView
      const options = view.options as SliderOptions
      const at = getSliderThumbIndex(state, options, { key: key(), index: slotProps().index })
      const expected = getSliderViewValues(state, options).values[at]
      if (expected !== undefined && input.valueAsNumber !== expected) {
        input.value = String(expected)
      }
    })
  }
  setContext(contextKey, {
    key,
    index: () => slotProps().index as number | undefined,
    props() {
      const rest = restProps()
      const { index, disabled } = slotProps()
      return {
        key: key(),
        index,
        disabled,
        'aria-describedby': rest['aria-describedby'],
        'aria-label': rest['aria-label'],
        'aria-labelledby': rest['aria-labelledby'],
        'aria-valuetext': rest['aria-valuetext'],
        getAriaLabel: rest.getAriaLabel,
        getAriaValueText: rest.getAriaValueText,
        onblur: guard(rest.onblur),
        onfocus: guard(rest.onfocus),
        onkeydown: rest.onkeydown,
        oninput: snapBack,
        onchange: snapBack,
        tabIndex: rest.tabIndex,
      }
    },
    attach(node: HTMLInputElement) {
      const ref = restProps().inputRef
      const set = (value: HTMLInputElement | null) =>
        typeof ref === 'function' ? ref(value) : ref && (ref.current = value)
      set(node)
      return () => set(null)
    },
  })
  return {
    slot: () => ({ ...slotProps(), key: key() }),
    rest: () => {
      const others = { ...restProps() }
      for (const name of INPUT_PROPS) delete others[name]
      return others
    },
  }
}

export interface SliderThumbInput {
  key(): unknown
  index(): number | undefined
  props(): Props
  attach(node: HTMLInputElement): () => void
}

export const useSliderThumbInput = () => getContext<SliderThumbInput>(contextKey)
