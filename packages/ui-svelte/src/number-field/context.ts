import { getContext, setContext } from 'svelte'
import type { Ref } from '@hamur/ui-core'

export interface NumberFieldScrubAreaContext {
  readonly isScrubbing: boolean
  readonly isTouchInput: boolean
  readonly isPointerLockDenied: boolean
  scrubAreaCursorRef: Ref<HTMLElement | null>
}

const scrubKey = Symbol('NumberFieldScrubArea')

export const setNumberFieldScrubAreaContext = (context: NumberFieldScrubAreaContext) =>
  setContext(scrubKey, context)

export function useNumberFieldScrubAreaContext() {
  const context = getContext<NumberFieldScrubAreaContext | undefined>(scrubKey)
  if (!context) {
    throw new Error(
      'Base UI: NumberFieldScrubAreaContext is missing. NumberFieldScrubArea parts must be placed within <NumberField.ScrubArea>.',
    )
  }
  return context
}
