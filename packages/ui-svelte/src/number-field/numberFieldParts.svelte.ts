import { createAttachmentKey } from 'svelte/attachments'
import type { NumberFieldView } from '@hamur/ui-dom/number-field'
import { useInstance, useSelect } from '../internals/primitive.svelte'
import { setNumberFieldScrubAreaContext } from './context'

type Props = Record<string | symbol, any>

/**
 * The scrub area's element and its flags as one number, and the context the Cursor reads: whether
 * this area is scrubbing, whether the input is touch and whether the pointer lock was denied.
 */
export function useNumberFieldScrubArea(slotProps: () => Props, restProps: () => Props) {
  const instance = useInstance('number-field')!
  let element = $state.raw<Element | null>(null)
  const flags = useSelect(
    instance,
    (state: NumberFieldView) =>
      Number(state.scrubbing && state.scrubArea !== null && state.scrubArea === element) |
      (Number(state.touchInput) << 1) |
      (Number(state.pointerLockDenied) << 2),
  )
  setNumberFieldScrubAreaContext({
    get isScrubbing() {
      return Boolean(flags.value & 1)
    },
    get isTouchInput() {
      return Boolean(flags.value & 2)
    },
    get isPointerLockDenied() {
      return Boolean(flags.value & 4)
    },
    scrubAreaCursorRef: { current: null },
  })
  const track = createAttachmentKey()
  const attach = (node: Element) => {
    element = node
    return () => {
      element = null
    }
  }
  return { slot: slotProps, rest: () => ({ ...restProps(), [track]: attach }) }
}
