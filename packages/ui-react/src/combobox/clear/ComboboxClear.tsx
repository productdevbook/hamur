'use client'
import * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { useTransitionStatus } from '../../internals/useTransitionStatus'
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete'
import { useComboboxInstance } from '../root/useComboboxInstance'

const visibleOf = (state: { clearVisible: boolean }) => state.clearVisible

/**
 * Clears the value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxClear(props: ComboboxClear.Props & React.RefAttributes<HTMLButtonElement>) {
  const instance = useComboboxInstance()
  const visible = useSelect(instance, visibleOf)
  // The exit of the button: it stays mounted until its exit animation ends.
  const { mounted, setMounted, transitionStatus } = useTransitionStatus(visible)
  const clearRef = React.useRef<HTMLButtonElement | null>(null)
  useOpenChangeComplete({
    open: visible,
    ref: clearRef,
    onComplete() {
      if (!visible) setMounted(false)
    },
  })
  const own = {
    children: 'x',
    ...props,
    ref: useMergedRefs(props.ref, clearRef),
    keepMounted: props.keepMounted || mounted,
    transitionStatus,
  }
  return usePart(instance, 'clear', own, 'button')
}

export interface ComboboxClearState {
  /**
   * Whether the popup is open.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the clear button should be visible.
   */
  visible: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface ComboboxClearProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ComboboxClearState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component should remain mounted in the DOM when not visible.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace ComboboxClear {
  export type State = ComboboxClearState
  export type Props = ComboboxClearProps
}
