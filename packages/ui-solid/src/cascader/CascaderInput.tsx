import { merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { invoke, usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CascaderPopupContext, useCascaderInstance } from './context'

/**
 * A text input that searches the cascader's paths. It keeps focus while the keys move the
 * highlight through the columns, named by `aria-activedescendant`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderInput(props: CascaderInputProps): JSX.Element {
  const instance = useCascaderInstance('Input')
  const inPopup = useContext(CascaderPopupContext)
  if (!instance) return null
  return usePart(
    instance,
    'input',
    merge(props, {
      inPopup,
      onInput(event: InputEvent) {
        invoke(
          untrack(() => props.onInput),
          event,
        )
        // A controlled or canceled change leaves the state as it was, so the text is not written
        // to the DOM again: it is put back once the slot's handler has run.
        const target = event.target as HTMLInputElement
        queueMicrotask(() => {
          const current = (instance.state as unknown as { inputValue: string }).inputValue
          if (target.value !== current) target.value = current
        })
      },
    }) as UsePartProps,
    'input',
  )
}

export interface CascaderInputState {
  /**
   * Whether the cascader is disabled.
   */
  disabled: boolean
  /**
   * Whether the popup is open.
   */
  open: boolean
}

export interface CascaderInputProps
  extends
    PartProps<CascaderInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CascaderInput {
  export type State = CascaderInputState
  export type Props = CascaderInputProps
}
