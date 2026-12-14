import { getContext, setContext, tick } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getImageCompareRootValue } from '@hamur/ui-dom/image-compare'
import type {
  ImageCompareApi,
  ImageCompareOptions,
  ImageCompareView,
} from '@hamur/ui-dom/image-compare'
import { useDirection } from '../internals/direction.svelte'
import { useIdScope } from '../internals/internals.svelte'
import { nameComponent, useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Handler = ((event: any) => void) | undefined

nameComponent('image-compare', 'ImageCompare')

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
const contextKey = Symbol('image-compare-handle-input')

/** The Root's `direction` option. */
export function useImageCompareRootOptions(uid: string, _authored: () => Props) {
  useIdScope(uid)
  const direction = useDirection()
  return () => ({ direction: direction.value })
}

/** The Root renders the author's props as they are. */
export function useImageCompareRoot(
  _instance: AnyInstance,
  uid: string,
  _options: () => Props,
  restProps: () => Props,
) {
  useIdScope(uid)
  return restProps
}

/** The Handle's props for its input reach it through the context, rendered after the Handle's children. */
export function useImageCompareHandle(slotProps: () => Props, restProps: () => Props) {
  const instance = useInstance('image-compare')!
  // The blur and focus that restore `:focus-visible` are internal and skip the author's handlers.
  const guard = (handler: Handler): Handler =>
    handler &&
    ((event) => {
      if (!(instance.api as unknown as ImageCompareApi).isRestoringFocus()) handler(event)
    })
  // A change the parent did not accept must not stay in the element.
  const snapBack = (event: Event) => {
    const input = event.currentTarget as HTMLInputElement
    void tick().then(() => {
      const view = instance.view(undefined)
      const expected = getImageCompareRootValue(
        view.state as ImageCompareView,
        view.options as ImageCompareOptions,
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

/** The input's names are slot props, from the Handle. */
export function useImageCompareInput(slotProps: () => Props, restProps: () => Props) {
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

export interface ImageCompareHandleInput {
  props(): Props
  attach(node: HTMLInputElement): () => void
}

export const useImageCompareHandleInput = () => getContext<ImageCompareHandleInput>(contextKey)
