'use client'
import type * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useInitialLiveRegionTextMutation } from '../../internals/useInitialLiveRegionTextMutation'
import { useComboboxInstance } from '../root/useComboboxInstance'

/**
 * Displays a status message whose content changes are announced politely to screen readers.
 * Useful for conveying the status of an asynchronously loaded list.
 * This component's root element must remain mounted in the DOM to announce
 * changes consistently across screen readers. Avoid hiding or removing the
 * component itself with `display: none`, `hidden`, `aria-hidden`, or conditional
 * rendering. Prefer updating or conditionally rendering its children instead.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxStatus(props: ComboboxStatus.Props & React.RefAttributes<HTMLDivElement>) {
  const ref = useMergedRefs(props.ref, useInitialLiveRegionTextMutation<HTMLDivElement>())
  return usePart(useComboboxInstance(), 'status', { ...props, ref }, 'div')
}

export interface ComboboxStatusState {}

export interface ComboboxStatusProps extends BaseUIComponentProps<'div', ComboboxStatusState> {}

export namespace ComboboxStatus {
  export type State = ComboboxStatusState
  export type Props = ComboboxStatusProps
}
