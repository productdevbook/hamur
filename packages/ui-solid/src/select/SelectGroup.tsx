import { createComponent, createSignal, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { SelectGroupContext, useSelectInstance } from './store'
import type { SelectGroupRegister } from './store'

export interface SelectGroupState {}

export interface SelectGroupProps extends PartProps<SelectGroupState> {
  [attribute: string]: any
}

/**
 * Groups related select items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectGroup(props: SelectGroupProps): JSX.Element {
  const instance = useSelectInstance()
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  // Kept outside the signal too: a label that unmounts in the update that mounts its replacement
  // clears its id from the cleanup, where the signal can still read the earlier value.
  let current: string | undefined
  const register: SelectGroupRegister = (next) => {
    if (isServer) return
    current = typeof next === 'function' ? next(current) : next
    const value = current
    setLabelId(() => value)
  }
  return createComponent(SelectGroupContext, {
    value: { register },
    get children() {
      return usePart(
        instance,
        'group',
        merge(props, {
          get labelId() {
            return labelId()
          },
        }) as UsePartProps,
        'div',
      )
    },
  })
}
