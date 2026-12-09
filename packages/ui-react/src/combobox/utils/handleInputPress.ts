import type * as React from 'react'
import { handleInputPress as handleDomInputPress } from '@hamur/ui-dom'
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { REASONS } from '../../internals/reasons'
import type { ComboboxStore } from '../store'

export function handleInputPress(
  event: React.MouseEvent<HTMLElement> & { baseUIHandlerPrevented?: boolean | undefined },
  store: ComboboxStore,
  disabled: boolean,
  shouldIgnoreTarget?: ((target: Element | null) => boolean) | undefined,
) {
  handleDomInputPress(
    event,
    {
      get inputElement() {
        return store.context.inputRef.current
      },
      get openOnInputClick() {
        return store.state.openOnInputClick
      },
      disabled,
      open: (nativeEvent) =>
        store.setOpen(true, createChangeEventDetails(REASONS.inputPress, nativeEvent)),
    },
    shouldIgnoreTarget,
  )
}
