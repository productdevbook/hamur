'use client'
import type * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { useInitialLiveRegionTextMutation } from '../../internals/useInitialLiveRegionTextMutation'
import { useComboboxInstance } from '../root/useComboboxInstance'

const emptyOf = (state: { empty: boolean }) => state.empty

/**
 * Renders its children only when the list is empty.
 * Requires the `items` prop on the root component.
 * Announces changes politely to screen readers.
 * This component's root element must remain mounted in the DOM to announce
 * changes consistently across screen readers. Avoid hiding or removing the
 * component itself with `display: none`, `hidden`, `aria-hidden`, or conditional
 * rendering. Prefer updating or conditionally rendering its children instead.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxEmpty(props: ComboboxEmpty.Props & React.RefAttributes<HTMLDivElement>) {
  const instance = useComboboxInstance()
  const empty = useSelect(instance, emptyOf)
  const ref = useMergedRefs(props.ref, useInitialLiveRegionTextMutation<HTMLDivElement>())
  return usePart(
    instance,
    'empty',
    { ...props, ref, children: empty ? props.children : null },
    'div',
  )
}

export interface ComboboxEmptyState {}

export interface ComboboxEmptyProps extends BaseUIComponentProps<'div', ComboboxEmptyState> {}

export namespace ComboboxEmpty {
  export type State = ComboboxEmptyState
  export type Props = ComboboxEmptyProps
}
