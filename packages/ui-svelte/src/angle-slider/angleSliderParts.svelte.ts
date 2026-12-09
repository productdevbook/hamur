import { getContext, setContext, tick } from 'svelte'
import { getAngleSliderValue } from '@hamur/ui-dom/angle-slider'
import type {
  AngleSliderApi,
  AngleSliderOptions,
  AngleSliderView,
} from '@hamur/ui-dom/angle-slider'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Handler = ((event: any) => void) | undefined

const INPUT_PROPS = [
  'aria-describedby',
  'aria-label',
  'aria-labelledby',
  'aria-valuetext',
  'getAriaValueText',
  'inputRef',
  'onblur',
  'onfocus',
  'onkeydown',
  'tabIndex',
]
const NAMES = ['aria-label', 'aria-labelledby', 'aria-describedby']
const contextKey = Symbol('angle-slider-thumb-input')

/** The Label's id is derived from the root's: an `id` prop is ignored. */
export function useAngleSliderLabel(slotProps: () => Props, restProps: () => Props) {
  return {
    slot: slotProps,
    rest: () => {
      const { id: _id, ...others } = restProps()
      return others
    },
  }
}

/** The Thumb's props for its input reach it through the context, rendered after the Thumb's children. */
export function useAngleSliderThumb(slotProps: () => Props, restProps: () => Props) {
  const instance = useInstance('angle-slider')!
  // The blur and focus that restore `:focus-visible` are internal and skip the author's handlers.
  const guard = (handler: Handler): Handler =>
    handler &&
    ((event) => {
      if (!(instance.api as unknown as AngleSliderApi).isRestoringFocus()) handler(event)
    })
  // A change the parent did not accept must not stay in the element.
  const snapBack = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement
    void tick().then(() => {
      const view = instance.view(undefined)
      const expected = getAngleSliderValue(
        view.state as AngleSliderView,
        view.options as AngleSliderOptions,
      )
      if (input.valueAsNumber !== expected) input.value = String(expected)
    })
  }
  setContext(contextKey, {
    props() {
      const rest = restProps()
      return {
        'aria-describedby': rest['aria-describedby'],
        'aria-label': rest['aria-label'],
        'aria-labelledby': rest['aria-labelledby'],
        'aria-valuetext': rest['aria-valuetext'],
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
    slot: slotProps,
    rest: () => {
      const others = { ...restProps() }
      for (const name of INPUT_PROPS) delete others[name]
      return others
    },
  }
}

/** The input's names are slot props: the Thumb's own win over the root's and the Field's. */
export function useAngleSliderInput(slotProps: () => Props, restProps: () => Props) {
  return {
    slot: () => {
      const rest = restProps()
      return { ...slotProps(), ...Object.fromEntries(NAMES.map((name) => [name, rest[name]])) }
    },
    rest: () => {
      const others = { ...restProps() }
      for (const name of NAMES) delete others[name]
      return others
    },
  }
}

export interface AngleSliderThumbInput {
  props(): Props
  attach(node: HTMLInputElement): () => void
}

export const useAngleSliderThumbInput = () => getContext<AngleSliderThumbInput>(contextKey)
