import { createComponent, createSignal, createUniqueId, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { ComboboxGroupContext, GroupCollectionContext, useComboboxInstance } from './store'
import type { ComboboxGroupRegister } from './store'

export interface ComboboxGroupState {}

export interface ComboboxGroupProps extends PartProps<ComboboxGroupState> {
  /**
   * Items to be rendered within this group.
   * When provided, child `Collection` components will use these items.
   */
  items?: readonly any[] | undefined
  [attribute: string]: any
}

/**
 * Groups related items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxGroup(props: ComboboxGroupProps): JSX.Element {
  const instance = useComboboxInstance()
  const [labelId, setLabelId] = createSignal<string | undefined>(undefined, { ownedWrite: true })
  // Kept outside the signal too: a label that unmounts in the update that mounts its replacement
  // clears its id from the cleanup, where the signal can still read the earlier value.
  let current: string | undefined
  const setLabel: ComboboxGroupRegister = (next) => {
    if (isServer) return
    current = typeof next === 'function' ? next(current) : next
    const value = current
    setLabelId(() => value)
  }
  return createComponent(ComboboxGroupContext, {
    value: { setLabelId: setLabel },
    get children() {
      return createComponent(GroupCollectionContext, {
        value: {
          get items() {
            return props.items
          },
        },
        get children() {
          return usePart(
            instance,
            'group',
            merge(omit(props, 'items'), {
              partKey: createUniqueId(),
              get labelId() {
                return labelId()
              },
            }) as UsePartProps,
            'div',
          )
        },
      })
    },
  })
}
